/**
 * 认证工具类 - 统一处理认证相关逻辑
 */

// 封装的 fetch 请求，自动处理认证过期
async function authFetch(url, options = {}) {
    const token = localStorage.getItem('token');
    
    // 自动添加 Authorization 头
    if (token && !options.headers) {
        options.headers = {};
    }
    if (token) {
        options.headers['Authorization'] = token;
    }
    
    try {
        const response = await fetch(url, options);
        const data = await response.json();
        
        // 检查是否认证过期或需要认证
        if (response.status === 401 || response.status === 403) {
            handleAuthExpired('认证已过期，请重新登录');
            throw new Error('认证已过期');
        }
        
        // 检查后端返回的特定错误码（根据你的后端定义）
        if (data.code === 401 || data.msg?.includes('认证') || data.msg?.includes('登录') || data.msg?.includes('token')) {
            handleAuthExpired('认证已过期，请重新登录');
            throw new Error('认证已过期');
        }
        
        return { response, data };
    } catch (error) {
        // 如果是网络错误，直接抛出
        if (error.message === '认证已过期') {
            throw error;
        }
        throw error;
    }
}

// 处理认证过期
function handleAuthExpired(message = '认证已过期，请重新登录') {
    // 显示提示
    showAuthExpiredAlert(message);
    
    // 清除本地存储
    localStorage.clear();
    
    // 延迟跳转，让用户看到提示
    setTimeout(() => {
        window.location.replace('login.html');
    }, 1500);
}

// 显示认证过期提示
function showAuthExpiredAlert(message) {
    // 创建自定义提示框
    const alertDiv = document.createElement('div');
    alertDiv.className = 'auth-expired-alert';
    alertDiv.innerHTML = `
        <div class="auth-alert-content">
            <div class="auth-alert-icon">⚠️</div>
            <div class="auth-alert-message">${message}</div>
            <div class="auth-alert-redirect">正在跳转到登录页...</div>
        </div>
    `;
    
    // 添加样式
    const style = document.createElement('style');
    style.textContent = `
        .auth-expired-alert {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 10000;
            animation: fadeIn 0.3s ease-in;
        }
        
        .auth-alert-content {
            background: white;
            padding: 30px 40px;
            border-radius: 8px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
            text-align: center;
            max-width: 400px;
            animation: slideDown 0.3s ease-out;
        }
        
        .auth-alert-icon {
            font-size: 48px;
            margin-bottom: 15px;
        }
        
        .auth-alert-message {
            font-size: 18px;
            color: #e74c3c;
            font-weight: bold;
            margin-bottom: 10px;
        }
        
        .auth-alert-redirect {
            font-size: 14px;
            color: #7f8c8d;
            margin-top: 10px;
        }
        
        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
        
        @keyframes slideDown {
            from {
                transform: translateY(-50px);
                opacity: 0;
            }
            to {
                transform: translateY(0);
                opacity: 1;
            }
        }
    `;
    
    document.head.appendChild(style);
    document.body.appendChild(alertDiv);
}

// 检查登录状态
function checkLoginStatus() {
    const username = localStorage.getItem('username');
    const token = localStorage.getItem('token');
    
    if (!username || !token) {
        window.location.replace('login.html');
        return false;
    }
    return true;
}

// 导出函数供其他文件使用
window.authFetch = authFetch;
window.handleAuthExpired = handleAuthExpired;
window.checkLoginStatus = checkLoginStatus;
