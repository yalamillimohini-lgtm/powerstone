from flask import Flask, render_template, request, jsonify
import sqlite3
import qrcode
import base64 
from io import BytesIO
import urllib.parse

app = Flask(__name__)

def connect_db():
    return sqlite3.connect("database.db")

def create_table():
    # Add security columns to existing orders table
    con=connect_db()
    columns = [
        ("payment_status", "TEXT DEFAULT 'PENDING'"),
        ("receipt_token", "TEXT"),
        ("receipt_used", "INTEGER DEFAULT 0")
    ]

    existing_columns = [
        row[1] for row in
        con.execute("PRAGMA table_info(orders)").fetchall()
    ]

    for column_name, column_type in columns:
        if column_name not in existing_columns:
            con.execute(
                f"ALTER TABLE orders ADD COLUMN {column_name} {column_type}"
            )

    con.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_unique_receipt_token
        ON orders(receipt_token)
    """)
    con = connect_db()
    con.execute("""
        CREATE TABLE IF NOT EXISTS foods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            stock INTEGER NOT NULL
        )
    """)
    # Add food category column
    columns = [
        row[1] for row in
        con.execute("PRAGMA table_info(foods)").fetchall()
    ]

    if "category" not in columns:
        con.execute("""
            ALTER TABLE foods
            ADD COLUMN category TEXT DEFAULT 'Veg'
        """)

    # Set food categories
    con.execute("""
        UPDATE foods
        SET category = 'Non-Veg'
        WHERE name = 'Egg Puff'
    """)
    con.execute("""
    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_date TEXT,
        total_amount REAL
         )
    """)
    con.execute("""
    CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER,
        food_id INTEGER,
        quantity INTEGER,
        FOREIGN KEY(order_id) REFERENCES orders(id),
        FOREIGN KEY(food_id) REFERENCES foods(id)
         )
    """)
    count = con.execute(
        "SELECT COUNT(*) FROM foods"
    ).fetchone()[0]

    if count == 0:
        con.executemany(
            "INSERT INTO foods (name, price, stock) VALUES (?, ?, ?)",
            [
                ("Fried Rice", 60, 20),
                ("Noodles", 50, 15),
                ("Sandwich", 40, 10)
            ]
        )

    con.commit()
    con.close()
def generate_qr():
    qr = qrcode.make("http://127.0.0.1:5000/demo-payment")
    qr.save("static/images/ecobite-qr.png")

@app.route("/")
def home():
    return render_template("student.html")

@app.route("/admin")
def admin():
    return render_template("admin.html")

@app.route("/api/foods", methods=["GET"])
def get_foods():
    con = connect_db()

    foods = con.execute(
        "SELECT * FROM foods"
    ).fetchall()

    con.close()

    return jsonify([
        {
            "id": f[0],
            "name": f[1],
            "price": f[2],
            "stock": f[3],
            "category": f[4]
        }
        for f in foods
    ])

@app.route("/api/demand-prediction")
def demand_prediction():
    con = connect_db()
    sales = con.execute("""
    SELECT
    f.id,
    f.name,
    COALESCE(s.total_sold, 0) AS total_sold
    FROM foods f
    LEFT JOIN (
    SELECT
    oi.food_id,
    SUM(oi.quantity) AS total_sold
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE date(o.order_date) >= date('now', '-7 days')
    GROUP BY oi.food_id) s ON s.food_id = f.id
    ORDER BY total_sold DESC, f.name ASC
    """).fetchall()
    con.close()
    result = []
    for item in sales:
        average = item[2] / 7
        result.append({
        "food_id": item[0],
        "food_name": item[1],
        "weekly_sales": item[2],
        "daily_average": round(average, 1),
        "suggested_quantity":round(average*1.2)
        })
    return jsonify(result)
@app.route("/api/foods", methods=["POST"])
def add_food():
    data = request.get_json()

    name = str(data.get("name", "")).strip()
    price = data.get("price")
    stock = data.get("stock")
    category = str(data.get("category", "Veg")).strip()

    if not name:
        return jsonify({"error": "Enter food name"}), 400

    if category not in ["Veg", "Non-Veg"]:
        return jsonify({"error": "Invalid food category"}), 400

    try:
        price = float(price)
        stock = int(stock)

        if price <= 0 or stock < 0:
            raise ValueError()

    except (ValueError, TypeError):
        return jsonify({"error": "Invalid price or stock"}), 400

    con = connect_db()

    con.execute(
        """INSERT INTO foods (name, price, stock, category)
           VALUES (?, ?, ?, ?)""",
        (name, price, stock, category)
    )

    con.commit()
    con.close()

    return jsonify({"message": "Food added successfully"})
@app.route("/api/inventory-summary")
def inventory_summary():

    con = connect_db()

    total_stock = con.execute("""
        SELECT COALESCE(SUM(stock), 0)
        FROM foods
    """).fetchone()[0]

    items_sold = con.execute("""
        SELECT COALESCE(SUM(quantity), 0)
        FROM order_items
    """).fetchone()[0]

    available_stock = total_stock - items_sold

    total_sales = con.execute("""
        SELECT COALESCE(SUM(total_amount), 0)
        FROM orders
    """).fetchone()[0]

    con.close()

    return jsonify({
        "total_stock": total_stock,
        "items_sold": items_sold,
        "available_stock": available_stock,
        "total_sales": round(total_sales, 2)
    })

@app.route("/api/foods/<int:food_id>", methods=["PUT"])
def update_food(food_id):
    data = request.get_json()

    try:
        price = float(data["price"])
        stock = int(data["stock"])
        if price <= 0 or stock < 0:
            raise ValueError()
    except (ValueError, TypeError, KeyError):
        return jsonify({"error": "Invalid price or stock"}), 400

    con = connect_db()
    con.execute(
        "UPDATE foods SET price=?, stock=? WHERE id=?",
        (price, stock, food_id)
    )
    con.commit()
    con.close()

    return jsonify({"message": "Food updated"})

@app.route("/api/foods/<int:food_id>", methods=["DELETE"])
def delete_food(food_id):
    con = connect_db()
    con.execute(
        "DELETE FROM foods WHERE id=?",
        (food_id,)
    )
    con.commit()
    con.close()

    return jsonify({"message": "Food deleted"})
@app.route("/api/orders", methods=["POST"])
def place_order():
    data = request.get_json()
    items = data.get("items", [])

    if not items:
        return jsonify({"error": "Cart is empty"}), 400

    con = connect_db()

    try:
        total = 0
        order_items = []

        for item in items:
            food = con.execute(
                "SELECT price, stock FROM foods WHERE id=?",
                (item["id"],)
            ).fetchone()

            quantity = int(item["quantity"])

            if not food or quantity <= 0 or food[1] < quantity:
                return jsonify({"error": "Food unavailable or insufficient stock"}), 400

            total += food[0] * quantity
            order_items.append((item["id"], quantity))

        cursor = con.execute(
            "INSERT INTO orders (order_date, total_amount) VALUES (datetime('now'), ?)",
            (total,)
        )

        order_id = cursor.lastrowid

        for food_id, quantity in order_items:
            con.execute(
                "INSERT INTO order_items (order_id, food_id, quantity) VALUES (?, ?, ?)",
                (order_id, food_id, quantity)
            )

            con.execute(
                "UPDATE foods SET stock = stock - ? WHERE id = ?",
                (quantity, food_id)
            )

        con.commit()
        return jsonify({
            "message": "Order placed successfully",
            "order_id": order_id,
            "total": total
        })

    except Exception as error:
        con.rollback()
        return jsonify({"error": str(error)}), 500

    finally:
        con.close()
@app.route("/payment")
def payment():
    amount = request.args.get("amount", "0")
    items=request.args.get("items","[]")
    try:
        amount = round(float(amount), 2)
        if amount < 0:
            amount = 0
    except (TypeError, ValueError):
        amount = 0

    qr_url = (
       "http://10.103.109.144:5000"
       + "/demo-payment?amount="
       + str(amount)
     )

    qr = qrcode.make(qr_url)

    buffer = BytesIO()
    qr.save(buffer, format="PNG")

    qr_base64 = base64.b64encode(
        buffer.getvalue()
    ).decode("ascii")

    return render_template(
        "payment.html",
        amount=amount,
        qr_base64=qr_base64,
        items=items
    )
@app.route("/demo-payment")
def demo_payment():
    amount = request.args.get("amount", "0")
    items=request.args.get("items","[]")
    try:
        amount = round(float(amount), 2)
        if amount < 0:
            amount = 0
    except (TypeError, ValueError):
        amount = 0

    qr_url = (
        request.host_url.rstrip("/")
        + "/demo-payment?amount="
        + str(amount)
        + "&items="
        + urllib.parse.quote(items)
    )
    qr = qrcode.make(qr_url)

    buffer = BytesIO()
    qr.save(buffer, format="PNG")

    qr_base64 = base64.b64encode(
        buffer.getvalue()
    ).decode("ascii")

    return render_template(
        "payment.html",
        amount=amount,
        qr_base64=qr_base64,
        items=items
    )
if __name__ == "__main__":
    create_table()
    generate_qr()
    app.run(host="0.0.0.0",port=5000,debug=True)