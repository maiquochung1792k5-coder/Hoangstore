
class WafService {
    constructor() {
        this.rules = [
            { id: "SQLI_01", pattern: /(\%27)|(\')|(\-\-)|(\%23)|(#)/i, desc: "SQL Injection: Character detected" },
            { id: "SQLI_02", pattern: /\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|ALL|LIMIT)\b/gi, desc: "SQL Injection: Keyword detected" },
            { id: "XSS_01", pattern: /<script.*?>.*?<\/script>/gi, desc: "Cross-Site Scripting: Script tag detected" },
            { id: "XSS_02", pattern: /on\w+ *= *(['"]?).*?\1/gi, desc: "Cross-Site Scripting: Event handler detected" },
            { id: "PATH_TRAVERSAL", pattern: /(\.\.\/|\.\.\\)/gi, desc: "Path Traversal: Directory escape detected" }
        ];
    }

    // HÀM MỚI: Lấy IP thực của Hưng xuyên qua Proxy/Load Balancer
    getClientIp(req) {
        const forwarded = req.headers['x-forwarded-for'];
        if (forwarded) {
            // Lấy địa chỉ đầu tiên trong danh sách (là IP thực của máy mày)
            return forwarded.split(',')[0].trim();
        }
        return req.socket.remoteAddress; // Trường hợp chạy Local
    }

    inspect(req) {
        const payload = JSON.stringify({
            body: req.body,
            query: req.query,
            params: req.params,
            url: req.url
        });

        for (let rule of this.rules) {
            if (rule.pattern.test(payload)) {
                return rule;
            }
        }
        return null;
    }

    middleware() {
        return (req, res, next) => {
            const violation = this.inspect(req);
            
            if (violation) {
                const realIp = this.getClientIp(req); // Gọi hàm lấy IP thực ở đây

                const logEntry = `
[SECURITY ALERT] ${new Date().toISOString()}
- Rule ID: ${violation.id}
- Description: ${violation.desc}
- Source IP (Real): ${realIp} 
- Target Path: ${req.originalUrl}
- User Agent: ${req.get('User-Agent')}
------------------------------------------`;
                console.error(logEntry);

                return res.status(403).json({
                    success: false,
                    error: "Security Policy Violation",
                    message: "Hệ thống đã chặn truy cập của bạn!",
                    trackingId: Date.now()
                });
            }
            next();
        };
    }
}

const waf = new WafService();
module.exports = waf;