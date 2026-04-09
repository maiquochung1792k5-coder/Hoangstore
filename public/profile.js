// public/profile.js

async function loadProfile() {
    const token = localStorage.getItem('token');
    
    // 1. Kiểm tra chìa khóa (Token) ngay lập tức
    if (!token) {
        console.log("Không tìm thấy Token, mời bạn đi đăng nhập!");
        window.location.href = 'login.html';
        return;
    }

    try {
        // 2. Gửi yêu cầu lấy thông tin cá nhân lên Azure
        const res = await fetch('/api/profile', {
            method: 'GET', // Ghi rõ phương thức cho chuyên nghiệp
            headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (res.ok) {
            const user = await res.json();
            // Đảm bảo các ID này trùng với ID trong file profile.html của mày
            if(document.getElementById('user-name')) {
                document.getElementById('user-name').innerText = user.username;
            }
            if(document.getElementById('user-email')) {
                document.getElementById('user-email').innerText = user.email;
            }
        } else {
            // Nếu Token sai hoặc hết hạn (mã lỗi 401/403)
            alert('Phiên đăng nhập hết hạn hoặc không hợp lệ!');
            logout();
        }
    } catch (error) {
        console.error("Lỗi kết nối Server:", error);
        alert('Không thể kết nối với Server. Kiểm tra lại nhé!');
    }
}

function logout() {
    localStorage.removeItem('token'); // Xóa chìa khóa
    window.location.href = 'login.html'; // Đá về trang đăng nhập
}

// Chạy hàm khi trang web đã nạp xong giao diện
document.addEventListener('DOMContentLoaded', loadProfile);