console.log("EcoBite javascript connected");

let cart = [];
let foods = [];

// Food images
const foodImages = {
    "Fried Rice": "/static/images/fried_rice.jpg.jpeg",
    "Masala Dosa": "/static/images/md.jpg.jpeg",
    "Burger": "/static/images/burger.jpg.jpeg",
    "chicken friedrice": "/static/images/chkf.jpg.jpeg",
    "Sandwich":"/static/images/sandwich.jpg.jpeg",
    "Noodles":"/static/images/Noodles.jpg.jpeg",
    "Chicken Biryani":"/static/images/chickenBiryani.jpg",
    "chickencurry":"/static/images/chickencurry.jpg",
    "eggcurry":"/static/images/eggcurry.jpg"
};

// Load food items
async function loadFoods() {
    try {
        const response = await fetch("/api/foods");
        foods = await response.json();

        const menu = document.getElementById("menu");
        menu.innerHTML = "";

        const vegFoods = foods.filter(
            food => food.category === "Veg"
        );

        const nonVegFoods = foods.filter(
            food => food.category === "Non-Veg"
        );

        function displaySection(title, items) {
            const heading = document.createElement("h2");
            heading.textContent = title;
            menu.appendChild(heading);

            const section = document.createElement("div");
            section.className = "menu";

            items.forEach(food => {
                const card = document.createElement("div");
                card.className = "food";

                const image = foodImages[food.name] || "";

                card.innerHTML = `
                    <img src="${image}"
                    alt="${food.name}"
                    style="width:100%; height:180px;
                    object-fit:cover; border-radius:10px;">
                    <h3>${food.name}</h3>
                    <p>Price: ₹${food.price}</p>
                    <p>Available Stock: ${food.stock}</p>

                    <button onclick="addToCart(${food.id})"
                        ${food.stock <= 0 ? "disabled" : ""}>
                        Add to Cart
                    </button>
                `;

                section.appendChild(card);
            });

            menu.appendChild(section);
        }

        displaySection("🥗 Veg Food Items", vegFoods);
        displaySection("🍗 Non-Veg Food Items", nonVegFoods);

    } catch (error) {
        console.error(error);
        document.getElementById("menu").textContent =
            "Unable to load food items.";
    }
}

// Add to cart
function addToCart(id) {
    const food = foods.find(item => item.id === id);

    if (!food) return;

    let item = cart.find(item => item.id === id);

    if (item) {
        if (item.quantity >= food.stock) {
            alert("Maximum available stock reached!");
            return;
        }
        item.quantity++;
    } else {
        cart.push({
            id: food.id,
            name: food.name,
            price: food.price,
            quantity: 1
        });
    }

    displayCart();
}

// Change quantity
function changeQuantity(id, value) {
    let item = cart.find(food => food.id === id);
    const food = foods.find(food => food.id === id);

    if (!item || !food) return;

    if (item.quantity + value > food.stock) {
        alert("Maximum available stock reached!");
        return;
    }

    item.quantity += value;

    if (item.quantity <= 0) {
        cart = cart.filter(food => food.id !== id);
    }

    displayCart();
}

// Remove item
function removeItem(id) {
    cart = cart.filter(food => food.id !== id);
    displayCart();
}

// Display cart
function displayCart() {
    let output = "";
    let total = 0;

    cart.forEach(item => {
        let amount = item.price * item.quantity;
        total += amount;

        output += `
            <div class="cart-item">
                <p>${item.name} - ₹${item.price}</p>

                <button onclick="changeQuantity(${item.id}, -1)">-</button>

                ${item.quantity}

                <button onclick="changeQuantity(${item.id}, 1)">+</button>

                <button onclick="removeItem(${item.id})">
                    Remove
                </button>

                <p>Amount: ₹${amount}</p>
            </div>
        `;
    });

    document.getElementById("cart").innerHTML = output;

    document.getElementById("total").innerText =
        "Total: ₹" + total;
}

// Place order
async function placeOrder() {
    if (cart.length === 0) {
        alert("Please add food items to cart!");
        return;
    }

    try {
        const response = await fetch("/api/orders", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                items: cart.map(item => ({
                    id: item.id,
                    quantity: item.quantity
                }))
            })
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Order failed");
            return;
        }

        alert(
            "Order placed successfully! Order ID: " +
            result.order_id
        );

        cart = [];
        displayCart();

        loadFoods();

    } catch (error) {
        alert("Unable to place order. Please try again.");
        console.error(error);
    }
}

loadFoods();
function showPayment() {

    if (cart.length === 0) {
        alert("Please add food items to cart!");
        return;
    }

    let total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );
    console.log("Cart Before Payment:",cart)
    const orderDetails = encodeURIComponent(
        JSON.stringify(cart)
    );
    console.log("cart details:",cart);

    window.location.href =
        "/payment?amount=" + encodeURIComponent(total) +
        "&items=" + orderDetails;
}