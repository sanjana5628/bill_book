
"use strict";

// ------------------------------------
// BILL BOOK - DATA AND STORAGE
// ------------------------------------

const STORAGE_KEYS = {
  shop: "billBookShop",
  products: "billBookProducts",
  bills: "billBookHistory"
};

const defaultShop = {
  name: "My Shop",
  address: "Enter your shop address",
  phone: "",
  upi: ""
};

let shop = loadData(STORAGE_KEYS.shop, defaultShop);
let products = loadData(STORAGE_KEYS.products, []);
let bills = loadData(STORAGE_KEYS.bills, []);
let cart = [];
let currentBill = null;

const $ = (id) => document.getElementById(id);

function loadData(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (error) {
    console.error("Could not load saved data:", error);
    return fallback;
  }
}

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function todayKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function showMessage(message) {
  alert(message);
}

// ------------------------------------
// SHOP PROFILE
// ------------------------------------

function updateShopDisplay() {
  $("displayShopName").textContent = shop.name;
  $("displayShopAddress").textContent = shop.address;
  $("displayShopPhone").textContent = shop.phone || "Phone not added";
}

function openShopDialog() {
  $("shopName").value = shop.name;
  $("shopAddress").value = shop.address;
  $("shopPhone").value = shop.phone;
  $("shopUpi").value = shop.upi;

  $("shopDialog").showModal();
}

$("editShopBtn").addEventListener("click", openShopDialog);

$("cancelShopBtn").addEventListener("click", () => {
  $("shopDialog").close();
});

$("shopForm").addEventListener("submit", (event) => {
  event.preventDefault();

  shop = {
    name: $("shopName").value.trim(),
    address: $("shopAddress").value.trim(),
    phone: $("shopPhone").value.trim(),
    upi: $("shopUpi").value.trim()
  };

  if (!shop.name) {
    showMessage("Please enter your shop name.");
    return;
  }

  saveData(STORAGE_KEYS.shop, shop);
  updateShopDisplay();
  $("shopDialog").close();

  showMessage("Shop profile saved successfully!");
});

// ------------------------------------
// PRODUCT MANAGEMENT
// ------------------------------------

$("productForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const name = $("productName").value.trim();
  const price = Number($("productPrice").value);
  const unit = $("productUnit").value.trim() || "piece";

  if (!name || !Number.isFinite(price) || price <= 0) {
    showMessage("Enter a valid product name and price.");
    return;
  }

  products.push({
    id: Date.now().toString() + Math.random().toString(16).slice(2),
    name,
    price,
    unit
  });

  saveData(STORAGE_KEYS.products, products);

  $("productForm").reset();

  renderProducts();
  renderProductSelect();
  updateDashboard();
});

function renderProducts() {
  const container = $("productList");
  $("inventoryCount").textContent = `${products.length} products`;

  if (products.length === 0) {
    container.innerHTML = '<p class="empty-message">No products added yet.</p>';
    return;
  }

  container.innerHTML = products.map(product => `
    <div class="product-item">
      <div>
        <strong>${escapeHTML(product.name)}</strong>
        <br>
        <small>${money(product.price)} / ${escapeHTML(product.unit)}</small>
      </div>
      <button class="danger-btn" data-delete-product="${escapeHTML(product.id)}">
        Delete
      </button>
    </div>
  `).join("");
}

$("productList").addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete-product]");
  if (!button) return;

  const productId = button.dataset.deleteProduct;

  if (cart.some(item => item.productId === productId)) {
    showMessage("This product is in the current bill. Remove it from the bill first.");
    return;
  }

  if (!confirm("Delete this product?")) return;

  products = products.filter(product => product.id !== productId);

  saveData(STORAGE_KEYS.products, products);
  renderProducts();
  renderProductSelect();
  updateDashboard();
});

function renderProductSelect() {
  const select = $("billProductSelect");

  select.innerHTML = '<option value="">Choose a product</option>';

  products.forEach(product => {
    const option = document.createElement("option");
    option.value = product.id;
    option.textContent = `${product.name} - ${money(product.price)}`;
    select.appendChild(option);
  });
}

// ------------------------------------
// BILL CART
// ------------------------------------

$("addToBillBtn").addEventListener("click", () => {
  const productId = $("billProductSelect").value;
  const quantity = Number($("billQuantity").value);

  const product = products.find(item => item.id === productId);

  if (!product) {
    showMessage("Please choose a product.");
    return;
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    showMessage("Enter a valid whole-number quantity.");
    return;
  }

  const existing = cart.find(item => item.productId === productId);

  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      unit: product.unit,
      quantity
    });
  }

  $("billQuantity").value = 1;

  renderCart();
});

function renderCart() {
  const body = $("billItems");

  if (cart.length === 0) {
    body.innerHTML = `
      <tr>
        <td colspan="5" class="empty-message">No items in this bill.</td>
      </tr>
    `;
    updateTotals();
    return;
  }

  body.innerHTML = cart.map(item => `
    <tr>
      <td>${escapeHTML(item.name)}</td>
      <td>${money(item.price)}</td>
      <td>${item.quantity}</td>
      <td>${money(item.price * item.quantity)}</td>
      <td>
        <button class="danger-btn" data-remove-item="${escapeHTML(item.productId)}">
          Remove
        </button>
      </td>
    </tr>
  `).join("");

  updateTotals();
}

$("billItems").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-item]");
  if (!button) return;

  cart = cart.filter(item => item.productId !== button.dataset.removeItem);
  renderCart();
});

// ------------------------------------
// BILL CALCULATIONS
// ------------------------------------

function calculateBill() {
  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const discountInput = Number($("discount").value) || 0;
  const taxInput = Number($("tax").value) || 0;

  const discountPercent = Math.min(Math.max(discountInput, 0), 100);
  const taxPercent = Math.min(Math.max(taxInput, 0), 100);

  const discountAmount = subtotal * discountPercent / 100;
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = taxableAmount * taxPercent / 100;
  const total = taxableAmount + taxAmount;

  return {
    subtotal,
    discountPercent,
    discountAmount,
    taxPercent,
    taxAmount,
    total
  };
}

function updateTotals() {
  const totals = calculateBill();

  $("subtotal").textContent = money(totals.subtotal);
  $("discountAmount").textContent = money(totals.discountAmount);
  $("taxAmount").textContent = money(totals.taxAmount);
  $("grandTotal").textContent = money(totals.total);
}

$("discount").addEventListener("input", updateTotals);
$("tax").addEventListener("input", updateTotals);

// ------------------------------------
// GENERATE BILL
// ------------------------------------

$("generateBillBtn").addEventListener("click", generateBill);

function generateBill() {
  if (cart.length === 0) {
    showMessage("Add at least one product before generating a bill.");
    return;
  }

  const customerName = $("customerName").value.trim() || "Walk-in Customer";
  const totals = calculateBill();

  const bill = {
    id: "BILL-" + Date.now(),
    date: new Date().toISOString(),
    day: todayKey(),
    customerName,
    shop: { ...shop },
    items: cart.map(item => ({ ...item })),
    ...totals
  };

  bills.unshift(bill);
  saveData(STORAGE_KEYS.bills, bills);

  currentBill = bill;

  renderInvoice(bill);
  renderHistory();
  updateDashboard();

  $("billResult").hidden = false;

  renderUPI(bill);

  showMessage("Bill generated and saved successfully!");
}

function renderInvoice(bill) {
  const itemRows = bill.items.map(item => `
    <tr>
      <td>${escapeHTML(item.name)}</td>
      <td>${item.quantity}</td>
      <td>${money(item.price * item.quantity)}</td>
    </tr>
  `).join("");

  $("invoiceContent").innerHTML = `
    <div id="printableBill">
      <h2>${escapeHTML(bill.shop.name)}</h2>
      <p>${escapeHTML(bill.shop.address)}</p>
      <p>${escapeHTML(bill.shop.phone)}</p>
      <hr>
      <p><strong>Bill ID:</strong> ${escapeHTML(bill.id)}</p>
      <p><strong>Date:</strong> ${new Date(bill.date).toLocaleString("en-IN")}</p>
      <p><strong>Customer:</strong> ${escapeHTML(bill.customerName)}</p>

      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>${itemRows}</tbody>
        </table>
      </div>

      <p>Subtotal: ${money(bill.subtotal)}</p>
      <p>Discount (${bill.discountPercent}%): ${money(bill.discountAmount)}</p>
      <p>Tax (${bill.taxPercent}%): ${money(bill.taxAmount)}</p>
      <h3>Grand Total: ${money(bill.total)}</h3>
      <hr>
      <p>Thank you for shopping with us!</p>
    </div>
  `;
}

// ------------------------------------
// UPI PAYMENT LINK
// ------------------------------------

function renderUPI(bill) {
  const container = $("qrCode");

  if (!bill.shop.upi || !/^[\w.-]+@[\w.-]+$/.test(bill.shop.upi)) {
    container.textContent =
      "Add a valid shop UPI ID in Shop Profile to prepare a payment link.";
    return;
  }

  const params = new URLSearchParams({
    pa: bill.shop.upi,
    pn: bill.shop.name,
    am: bill.total.toFixed(2),
    cu: "INR",
    tn: bill.id
  });

  const upiLink = "upi://pay?" + params.toString();

  container.innerHTML = `
    <p><strong>UPI payment link prepared</strong></p>
    <p>${money(bill.total)}</p>
    <button type="button" class="secondary-btn" id="copyUPILinkBtn">
      Copy UPI Link
    </button>
    <p><small>QR generation will be added with an offline QR library.</small></p>
  `;

  $("copyUPILinkBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(upiLink);
      showMessage("UPI link copied. Open a compatible UPI app to test it.");
    } catch (error) {
      showMessage("Could not copy the link. Please try again.");
    }
  });
}

// ------------------------------------
// DOWNLOAD BILL AS IMAGE
// ------------------------------------

$("downloadBillBtn").addEventListener("click", downloadBillImage);

function downloadBillImage() {
  if (!currentBill) {
    showMessage("Generate a bill first.");
    return;
  }

  const bill = currentBill;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  canvas.width = 900;
  canvas.height = 1050;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  let y = 65;

  function writeLine(text, size = 25, bold = false) {
    ctx.fillStyle = "#25263a";
    ctx.font = `${bold ? "bold " : ""}${size}px Arial`;
    ctx.fillText(String(text), 55, y);
    y += size + 17;
  }

  writeLine(bill.shop.name, 38, true);
  writeLine(bill.shop.address, 20);
  writeLine("Phone: " + (bill.shop.phone || "-"), 20);

  y += 10;
  writeLine("Bill: " + bill.id, 21, true);
  writeLine("Customer: " + bill.customerName, 20);
  writeLine("Date: " + new Date(bill.date).toLocaleString("en-IN"), 18);

  y += 10;
  writeLine("ITEM                     QTY             AMOUNT", 20, true);

  bill.items.forEach(item => {
    writeLine(
      `${item.name}     ${item.quantity}     ${money(item.price * item.quantity)}`,
      19
    );
  });

  y += 15;
  writeLine("Subtotal: " + money(bill.subtotal), 21);
  writeLine("Discount: " + money(bill.discountAmount), 21);
  writeLine("Tax: " + money(bill.taxAmount), 21);
  writeLine("TOTAL: " + money(bill.total), 30, true);

  y += 30;
  writeLine("Thank you for shopping with us!", 22);

  canvas.toBlob(blob => {
    if (!blob) {
      showMessage("Could not create the bill image.");
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${bill.id}.png`;
    link.click();

    URL.revokeObjectURL(url);
  }, "image/png");
}

// ------------------------------------
// SHARE BILL THROUGH WHATSAPP
// ------------------------------------

$("shareWhatsAppBtn").addEventListener("click", () => {
  if (!currentBill) {
    showMessage("Generate a bill first.");
    return;
  }

  const bill = currentBill;

  const message = [
    `*${bill.shop.name}*`,
    `Bill: ${bill.id}`,
    `Customer: ${bill.customerName}`,
    "",
    ...bill.items.map(item =>
      `${item.name} x ${item.quantity} = ${money(item.price * item.quantity)}`
    ),
    "",
    `Subtotal: ${money(bill.subtotal)}`,
    `Discount: ${money(bill.discountAmount)}`,
    `Tax: ${money(bill.taxAmount)}`,
    `*Total: ${money(bill.total)}*`,
    "",
    "Thank you for shopping with us!"
  ].join("\n");

  const url = "https://wa.me/?text=" + encodeURIComponent(message);
  window.open(url, "_blank", "noopener,noreferrer");
});

// ------------------------------------
// BILL HISTORY
// ------------------------------------

function renderHistory(searchText = "") {
  const body = $("historyList");

  const filteredBills = bills.filter(bill =>
    bill.id.toLowerCase().includes(searchText.toLowerCase()) ||
    bill.customerName.toLowerCase().includes(searchText.toLowerCase())
  );

  $("historyCount").textContent = `${filteredBills.length} bills`;

  if (filteredBills.length === 0) {
    body.innerHTML = `
      <tr>
        <td colspan="5" class="empty-message">No bills found.</td>
      </tr>
    `;
    return;
  }

  body.innerHTML = filteredBills.map(bill => `
    <tr>
      <td>${escapeHTML(bill.id)}</td>
      <td>${escapeHTML(bill.customerName)}</td>
      <td>${new Date(bill.date).toLocaleDateString("en-IN")}</td>
      <td>${money(bill.total)}</td>
      <td>
        <button class="secondary-btn" data-view-bill="${escapeHTML(bill.id)}">
          View
        </button>
      </td>
    </tr>
  `).join("");
}

$("historySearch").addEventListener("input", (event) => {
  renderHistory(event.target.value);
});

$("historyList").addEventListener("click", (event) => {
  const button = event.target.closest("[data-view-bill]");
  if (!button) return;

  const bill = bills.find(item => item.id === button.dataset.viewBill);
  if (!bill) return;

  currentBill = bill;
  renderInvoice(bill);
  renderUPI(bill);
  $("billResult").hidden = false;

  $("billResult").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});

// ------------------------------------
// DASHBOARD SUMMARY
// ------------------------------------

function updateDashboard() {
  const todayBills = bills.filter(bill => bill.day === todayKey());

  const todayTotal = todayBills.reduce(
    (sum, bill) => sum + bill.total,
    0
  );

  $("todaySales").textContent = money(todayTotal);
  $("todayBillCount").textContent = todayBills.length;
  $("productCount").textContent = products.length;
}

// ------------------------------------
// RESET CURRENT BILL
// ------------------------------------

$("resetBillBtn").addEventListener("click", () => {
  if (cart.length === 0) return;

  if (!confirm("Clear all items from the current bill?")) return;

  cart = [];
  currentBill = null;

  $("customerName").value = "";
  $("discount").value = 0;
  $("tax").value = 0;
  $("billQuantity").value = 1;

  $("billResult").hidden = true;

  renderCart();
});

// ------------------------------------
// INITIALIZE APPLICATION
// ------------------------------------

function initializeApp() {
  updateShopDisplay();
  renderProducts();
  renderProductSelect();
  renderCart();
  renderHistory();
  updateDashboard();

  $("billResult").hidden = true;
}

initializeApp();

// ------------------------------------
// SERVICE WORKER REGISTRATION
// ------------------------------------

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js")
      .then(() => console.log("Offline support registered."))
      .catch(error => console.error("Service worker error:", error));
  });
}
