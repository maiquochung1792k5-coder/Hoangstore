async function loadStudents() {
    const list = document.getElementById('student-list');
    try {
        const res = await fetch('/api/students');
        const students = await res.json();

        if (students.length === 0) {
            list.innerHTML = '<tr><td colspan="6" style="text-align:center;">Chưa có dữ liệu sinh viên nào.</td></tr>';
            return;
        }

        list.innerHTML = students.map(s => `
            <tr>
                <td><strong>${s.student_id}</strong></td>
                <td>${s.full_name}</td>
                <td>${new Date(s.dob).toLocaleDateString('vi-VN')}</td>
                <td><span class="major-tag">${s.major_name || 'Chưa phân ngành'}</span></td>
                <td><span class="gpa-badge">${s.gpa.toFixed(2)}</span></td>
                <td><i class="fas fa-check-circle" style="color: #4caf50;"></i> Đã xác thực</td>
            </tr>
        `).join('');
    } catch (err) {
        list.innerHTML = '<tr><td colspan="6" style="text-align:center; color:red;">Lỗi kết nối Azure SQL Database!</td></tr>';
    }
}

document.addEventListener('DOMContentLoaded', loadStudents);