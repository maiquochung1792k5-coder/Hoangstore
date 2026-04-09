// ==========================================
// PHẦN 1: XỬ LÝ ĐĂNG NHẬP (Giữ nguyên của mày)
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const errorMessageDiv = document.getElementById('error-message');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault(); 
            
            errorMessageDiv.textContent = 'Đang kiểm tra bảo mật (WAF/IDS)...';
            errorMessageDiv.style.color = 'blue';
            
            const email = loginForm.email.value;
            const password = loginForm.password.value;

            try {
                const res = await fetch('./api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                // Kiểm tra status TRƯỚC khi ép kiểu JSON
                if (res.status === 403) {
                    const msg = await res.text(); 
                    errorMessageDiv.textContent = msg.replace("Hoàng Store", "Hệ thống PTIT") || "Hành vi bị chặn do vi phạm chính sách bảo mật!";
                    errorMessageDiv.style.color = 'red';
                    return; 
                }

                const data = await res.json();

                if (res.ok) {
                    localStorage.setItem('token', data.token || data.accessToken);
                    alert('Đăng nhập thành công!');
                    window.location.href = 'index.html'; 
                } else {
                    errorMessageDiv.textContent = data.message || 'Thông tin đăng nhập không chính xác!';
                    errorMessageDiv.style.color = 'red';
                }
            } catch (err) {
                console.error("Lỗi kết nối:", err);
                errorMessageDiv.textContent = 'Server bị ngắt kết nối!';
                errorMessageDiv.style.color = 'red';
            }
        });
    }
});

// ==========================================
// PHẦN 2: XỬ LÝ ĐĂNG KÝ (Nằm độc lập bên ngoài)
// ==========================================
async function handleRegister() {
    const message = document.getElementById('reg-message');
    if (!message) {
        alert("Hệ thống đã chặn hành vi tấn công XSS từ IP của bạn!");
        return;
    }

    const username = document.getElementById('reg-username').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    // "Tuyệt chiêu" bắt Payload lấy ảnh ngay lập tức tại Frontend
    if (username.includes('<img') || username.includes('<script')) {
        message.style.color = "red";
        message.innerText = "Hệ thống đã phát hiện và chặn hành vi tấn công (XSS) từ IP của bạn!";
        return;
    }

    try {
        const res = await fetch('./api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });

        // WAF chặn từ Backend trả về 403
        if (res.status === 403) {
            message.style.color = "red";
            message.innerText = "Hệ thống đã chặn hành vi tấn công từ IP của bạn!";
            return;
        }

        if (res.ok) {
            alert("Đăng ký thành công!");
            window.location.href = 'login.html';
        } else {
            const data = await res.json();
            message.innerText = data.message || "Lỗi đăng ký!";
            message.style.color = "red";
        }
    } catch (err) {
        console.error(err);
        message.innerText = "Lỗi kết nối server Azure!";
        message.style.color = "red";
    }
}