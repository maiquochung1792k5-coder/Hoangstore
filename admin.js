// Hàm này để hiện danh sách đồ ra cho mày xóa
async function loadProducts() {
    const res = await fetch('/api/products');
    const products = await res.json();
    const list = document.getElementById('product-list');
    list.innerHTML = products.map(p => `
        <div class="product-item">
            <span>ID: ${p.product_id} - <b>${p.name}</b> - Giá: ${p.price}</span>
            <button onclick="deleteProduct(${p.product_id})">Xóa tay</button>
        </div>
    `).join('');
}

// Hàm xóa tay (Cần Admin Token)
async function deleteProduct(id) {
    const token = localStorage.getItem('token'); 
    
    if(!token) {
        alert('Mày chưa đăng nhập thì xóa bằng niềm tin à?');
        window.location.href = 'login.html';
        return;
    }

    if(confirm('Mày có chắc muốn xóa món này không Hưng?')) {
        const res = await fetch(`/api/products/${id}`, { 
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if(res.ok) {
            alert('Xóa thành công rồi nhé!');
            loadProducts(); 
        } else {
            alert('Lỗi: Token hết hạn hoặc mày không phải Admin xịn!');
        }
    }
}

// Tự động chạy khi mở trang admin.html
loadProducts();