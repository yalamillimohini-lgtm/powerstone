async function loadFoods() {
    const response = await fetch("/api/foods");
    const foods = await response.json();

    const list = document.getElementById("foodList");
    list.innerHTML = "";

    foods.forEach(food => {
        const card = document.createElement("div");
        card.className = "food";

        const title = document.createElement("h3");
        title.textContent = food.name;

        const details = document.createElement("p");
        details.textContent =
            `Price: ₹${food.price} | Stock: ${food.stock}`;

        const update = document.createElement("button");
        update.textContent = "Update";
        update.onclick = () => updateFood(food);

        const remove = document.createElement("button");
        remove.textContent = "Delete";
        remove.onclick = () => deleteFood(food.id);

        card.append(title, details, update, remove);
        list.appendChild(card);
    });
}

async function addFood() {
    const name = document.getElementById("name").value;
    const price = document.getElementById("price").value;
    const stock = document.getElementById("stock").value;

    const response = await fetch("/api/foods", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({name, price, stock})
    });

    const result = await response.json();

    if (!response.ok) {
        alert(result.error);
        return;
    }

    alert("Food added successfully!");

    document.getElementById("name").value = "";
    document.getElementById("price").value = "";
    document.getElementById("stock").value = "";

    loadFoods();
}
async function addNonVegFoods() {

    const nonVegFoods = [
        {
            name: "Chicken Biryani",
            price: 120,
            stock: 20,
            category: "Non-Veg"
        },
        {
            name: "chicken friedrice",
            price: 100,
            stock: 20,
            category: "Non-Veg"
        },
        {
            name: "chickencurry",
            price: 110,
            stock: 20,
            category: "Non-Veg"
        },
        {
            name:"eggcurry",
            price:50,
            stock:40,
            category:"Non-Veg"
        }
    ];

    for (const food of nonVegFoods) {

        const response = await fetch("/api/foods", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(food)
        });

        const result = await response.json();

        console.log(result);
    }

    alert("3 Non-Veg items added successfully!");

    loadFoods();
}

async function updateFood(food) {
    const price = prompt("Enter new price:", food.price);
    if (price === null) return;

    const stock = prompt("Enter new stock:", food.stock);
    if (stock === null) return;

    const response = await fetch(`/api/foods/${food.id}`, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({price, stock})
    });

    const result = await response.json();

    if (!response.ok) {
        alert(result.error);
        return;
    }

    loadFoods();
}

async function deleteFood(id) {
    if (!confirm("Delete this food item?")) return;

    await fetch(`/api/foods/${id}`, {
        method: "DELETE"
    });

    loadFoods();
}

loadFoods();
async function loadDemandPrediction() {

    try {
        const response = await fetch("/api/demand-prediction");
        const data = await response.json();

        let output = "";

        if (!response.ok) {
            throw new Error("Unable to load demand data");
        }

        if (data.length === 0) {
            document.getElementById("demandResults").innerHTML =
                "<p>No sales data available yet.</p>";
            return;
        }

        data.sort((a, b) =>
            b.weekly_sales - a.weekly_sales
        );

        const mostSelling = data[0];
        const leastSelling = data[data.length - 1];

        output += `
            <div class="food">
                <h3>🏆 Most Selling Food</h3>
                <p>${mostSelling.food_name}</p>
                <p>Weekly Sales: ${mostSelling.weekly_sales}</p>
            </div>

            <div class="food">
                <h3>📉 Least Selling Food</h3>
                <p>${leastSelling.food_name}</p>
                <p>Weekly Sales: ${leastSelling.weekly_sales}</p>
            </div>
        `;

        data.forEach(item => {
            output += `
                <div class="food">
                    <h3>${item.food_name}</h3>
                    <p>Weekly Sales: ${item.weekly_sales}</p>
                    <p>Daily Average: ${item.daily_average}</p>
                    <h4>Tomorrow Prepare:
                    ${item.suggested_quantity} plates</h4>
                </div>
            `;
        });

        document.getElementById("demandResults").innerHTML = output;

    } catch (error) {
        console.error("Demand Prediction Error:", error);
        document.getElementById("demandResults").innerHTML =
            "<p>Unable to load demand prediction.</p>";
    }
}
async function loadInventorySummary() {

    try {
        const response = await fetch("/api/inventory-summary");

        const data = await response.json();

        if (!response.ok) {
            throw new Error("Failed to load inventory");
        }

        document.getElementById("totalStock").innerText =
            data.total_stock;

        document.getElementById("itemsSold").innerText =
            data.items_sold;

        document.getElementById("availableStock").innerText =
            data.available_stock;

        document.getElementById("totalSales").innerText =
            "₹" + data.total_sales;

    } catch (error) {
        console.error("Inventory Error:", error);
    }
}
loadInventorySummary();