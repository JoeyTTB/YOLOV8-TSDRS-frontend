document.addEventListener('DOMContentLoaded', function() {
    // 检查登录状态
    checkLoginStatus();
    //显示用户头像
    getUserAvatar();

    // 获取DOM元素
    const uploadBox = document.getElementById('uploadBox');
    const uploadSection = document.getElementsByClassName('upload-section');
    const fileInput = document.getElementById('fileInput');
    const fileInfo = document.getElementById('fileInfo');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const previewContainer = document.getElementById('previewContainer');
    const resultContainer = document.getElementById('resultContainer');
    const logoutBtn = document.getElementById('logoutBtn');
    const token = localStorage.getItem('token');
    const uploadAvatar = document.getElementById('uploadAvatar');
    const currentTimeSpan = document.getElementById('currentTime');
    const videoBtn = document.getElementById('videoBtn');

    // 更新时间显示
    function updateTime() {
        const now = new Date();
        currentTimeSpan.textContent = now.toLocaleString('zh-CN');
    }
    updateTime();
    setInterval(updateTime, 1000);

    // 检查登录状态
    function checkLoginStatus() {
        const username = localStorage.getItem('username');
        if (!username) {
            window.location.replace('login.html');
            return;
        }
        // 更新用户名显示
        const usernameElement = document.getElementById('username');
        if (usernameElement) {
            usernameElement.textContent = username;
        }
    }

    //获取用户头像
    async function getUserAvatar() {
        const avatar = localStorage.getItem('avatar');
        const avatarHTML = document.getElementById('page-avatar');
        const username = localStorage.getItem('username');
        if(!avatar) {
            try {
                const { data } = await authFetch('http://localhost:8082/account/avatar/' + username, {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });
                if (data.code != 1) {
                    throw new Error();
                }
                localStorage.setItem('avatar', data.data);
                avatarHTML.src = data.data;
            } catch (error) {
                if (error.message !== '认证已过期') {
                    console.error('获取头像失败:', error);
                }
            }
        } else {
            avatarHTML.src = avatar;
        }
    }

    // 登出处理
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async function() {
            const username = localStorage.getItem('username');
            try {
                const response = await fetch('http://localhost:8082/account/logout', {
                    method: 'GET',
                    headers: {
                        'Authorization': token,
                        'Content-Type': 'application/json'
                    }
                });
                const data = await response.json();
                if (data.code != 4) {
                    throw new Error(data.msg);
                }
                alert("登出成功!");
                localStorage.clear();
                window.location.replace('login.html');
            } catch (error) {
                alert('登出失败：' + error.message);
                window.location.replace('login.html');
            }
        });
    }

    //打开摄像头并预览
    let isCameraOpen = false;
    let stream = null;
    if(videoBtn) {
        videoBtn.addEventListener('click', async function()  {
            isCameraOpen = !isCameraOpen;
            const previewHTML = `<video id="videoElement" autoplay playsInline></video>`;
            previewContainer.innerHTML = previewHTML;
            const videoEl = document.getElementById('videoElement');
            if(isCameraOpen == false) {
                analyzeBtn.disabled = true;
                if (videoEl.srcObject) {
                    const tracks = videoEl.srcObject.getTracks();
                    tracks.forEach(track => track.stop());
                    videoEl.srcObject = null;
                    stream = null;
                }
                // 清除预览
                previewContainer.innerHTML = '<div class="empty-hint">暂无预览内容</div>';
                
                // 禁用分析按钮
                analyzeBtn.disabled = true;
                
                // 清除结果
                resultContainer.innerHTML = '<div class="empty-hint">暂无识别结果</div>';

                // 清除本地存储中的相关数据
                localStorage.removeItem('currentFile');
                localStorage.removeItem('preview');
                localStorage.removeItem('lastResult');
                videoBtn.textContent = '开启摄像头';
                videoBtn.style = `background-color: #3498db;color: white;padding: 5px;margin-left: 50px;
                border: none;border-radius: 4px;cursor: pointer;transition: 0.3s;`
                uploadBox.hidden = false;
                videoBtn.disabled = false;
                analyzeBtn.addEventListener('click', startCameraAnalysis);
                window.location.reload();
            } else {
                uploadBox.hidden = true;
                videoBtn.textContent = '关闭摄像头';
                videoBtn.style = `background-color: #e74c3c;color: white;padding: 5px;margin-left: 50px;
                border: none;border-radius: 4px;cursor: pointer;transition: 0.3s;`
                analyzeBtn.addEventListener('click', startCameraAnalysis);
            }
            const navigator = window.navigator.mediaDevices;
            const devices = await navigator.enumerateDevices();
            if (devices) {
                stream = await navigator.getUserMedia({
                    audio: false,
                    video: {
                    width: 300,
                    height: 300,
                    facingMode: "user", // 前置摄像头
                    },
                });
                if (!videoEl) return;
                videoEl.srcObject = stream;
                videoEl.play();
                analyzeBtn.disabled = false;
            }
            videoBtn.disabled = false;
        });
    }

    // 文件上传相关事件监听
    uploadBox.addEventListener('click', () => fileInput.click());
    uploadBox.addEventListener('dragover', handleDragOver);
    uploadBox.addEventListener('drop', handleDrop);
    fileInput.addEventListener('change', handleFileSelect);
    analyzeBtn.addEventListener('click', startAnalysis);

    // 处理拖拽
    function handleDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        uploadBox.style.borderColor = '#3498db';
    }

    function handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        uploadBox.style.borderColor = '#ddd';
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFiles(files[0]);
        }
    }

    // 处理文件选择
    function handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            handleFiles(file);
        }
    }

    // 处理文件
    function handleFiles(file) {
        const validImageTypes = ['image/jpeg', 'image/png', 'image/jpg'];
        const validVideoTypes = ['video/mp4', 'video/avi'];
        
        if (!validImageTypes.includes(file.type) && !validVideoTypes.includes(file.type)) {
            alert('请上传支持的文件格式！');
            return;
        }

        // 显示文件信息
        fileInfo.style.display = 'flex';
        document.getElementById('fileName').textContent = `文件名: ${file.name} | 大小: ${formatFileSize(file.size)}`;
        analyzeBtn.disabled = false;
        videoBtn.disabled = true;

        // 保存文件信息到本地存储
        const fileData = {
            name: file.name,
            type: file.type,
            size: file.size,
            lastModified: new Date().toLocaleString()
        };
        localStorage.setItem('currentFile', JSON.stringify(fileData));

        // 预览
        if (validImageTypes.includes(file.type)) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const previewHTML = `<img src="${e.target.result}" style="max-width: 100%; max-height: 300px;">`;
                previewContainer.innerHTML = previewHTML;
                localStorage.setItem('preview', previewHTML);
            };
            reader.readAsDataURL(file);
        } else {
            const video = document.createElement('video');
            video.src = URL.createObjectURL(file);
            video.controls = true;
            video.style.maxWidth = '100%';
            video.style.maxHeight = '300px';
            previewContainer.innerHTML = '';
            previewContainer.appendChild(video);
        }
    }

    let ws = null;
    let canvas = null;
    let ctx = null;
    
    async function startCameraAnalysis() {
        // 向服务器传输数据
        analyzeBtn.disabled = true;
        ws = io('http://localhost:5000'); // WebSocket监听地址
        
        // 使用canvas显示结果
        const resultHTML = `<canvas id="resultCanvas" width="300" height="300" style="border: 1px solid #ddd;"></canvas>`;
        resultContainer.innerHTML = resultHTML;
        canvas = document.getElementById('resultCanvas');
        ctx = canvas.getContext('2d');
    
        ws.on('connect', () => {
            console.log('WebSocket connection established');
            
            // 使用canvas捕获摄像头帧并发送
            let isProcessing = false;  // 防止并发处理
            
            const sendFrame = () => {
                if (!ws.connected || isProcessing) return;
                
                // 从video元素获取当前帧
                const videoEl = document.getElementById('videoElement');
                if (!videoEl) return;
                
                isProcessing = true;
                
                // 创建临时canvas来捕获帧（降低分辨率）
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = 320;  // 降低分辨率
                tempCanvas.height = 320;
                const tempCtx = tempCanvas.getContext('2d');
                tempCtx.drawImage(videoEl, 0, 0, 320, 320);
                
                // 转换为JPEG并发送（降低质量）
                tempCanvas.toBlob((blob) => {
                    if (blob && ws.connected) {
                        ws.emit('video_frame', blob);
                        // console.log('frame sent, size:', blob.size);  // 减少日志
                    }
                    isProcessing = false;  // 处理完成
                }, 'image/jpeg', 0.7);  // 降低质量到70%
            };
            
            // 每300ms发送一帧（降低频率）
            const intervalId = setInterval(sendFrame, 300);
            
            // 接收处理后的图片
            let frameCount = 0;
            ws.on('processed_frame', (data) => {
                frameCount++;
                
                // 每10帧打印一次日志
                if (frameCount % 10 === 0) {
                    console.log('Received 10 frames, last size:', data.byteLength);
                }
                
                if (data.byteLength === 0) {
                    return;
                }
                
                // 将接收到的图片数据显示在canvas上
                const blob = new Blob([data], { type: 'image/jpeg' });
                const url = URL.createObjectURL(blob);
                const img = new Image();
                img.onload = () => {
                    ctx.drawImage(img, 0, 0, 300, 300);
                    URL.revokeObjectURL(url);
                };
                img.src = url;
            });
            
            // 断开连接时清理定时器
            ws.on('disconnect', () => {
                clearInterval(intervalId);
            });
        });
    
        ws.on('disconnect', () => {
            console.log('WebSocket connection closed');
            analyzeBtn.disabled = false;
        });
    
        ws.on('error', (error) => {
            console.error('WebSocket error:', error);
            analyzeBtn.disabled = false;
        });
    }

    async function startAnalysis() {
        const file = fileInput.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);

        try {
            resultContainer.innerHTML = '<div class="loading">正在分析中，请稍候...</div>';
            analyzeBtn.disabled = true;

            // 发送请求到后端API
            let result;
            if(file.type.includes('image')) {
                const { data } = await authFetch('http://localhost:8082/api/detect_image', {
                    method: 'POST',
                    body: formData
                });
                result = data;
            }
            else if(file.type.includes('video')) {
                const { data } = await authFetch('http://localhost:8082/api/detect_video', {
                    method: 'POST',
                    body: formData
                });
                result = data;
            }
            if (result.code != 1) {
                throw new Error(`请求失败: ${result.msg}`);
            }
            displayResults(result);
            
            // 更新积分信息
            await updatePoints();
            
            // 保存到历史记录
            const username = localStorage.getItem('username');
            const historyData = {
                fileName: file.name,
                fileType: file.type.includes('image') ? '图片' : '视频',
                analysisResult: result.data,
                username: username
            };
            
            const { data: historyResult } = await authFetch('http://localhost:8082/history/save', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(historyData)
            });
            if (historyResult.code !== 1) {
                console.error('保存历史记录失败:', historyResult.msg);
            }

        } catch (error) {
            resultContainer.innerHTML = `<div class="error">分析失败: ${error.message}</div>`;
            console.error('分析错误:', error);
        } finally {
            analyzeBtn.disabled = false;
        }
    }

    // 恢复上次的分析状态
    function restoreLastAnalysis() {
        const currentFile = localStorage.getItem('currentFile');
        const preview = localStorage.getItem('preview');
        const lastResult = localStorage.getItem('lastResult');

        if (currentFile) {
            const fileData = JSON.parse(currentFile);
            fileInfo.style.display = 'flex';
            document.getElementById('fileName').textContent = `文件名: ${fileData.name} | 大小: ${formatFileSize(fileData.size)}`;
            analyzeBtn.disabled = false;
            videoBtn.disabled = true;
        }

        if (preview) {
            previewContainer.innerHTML = preview;
        }

        if (lastResult) {
            displayResults(JSON.parse(lastResult));
        }
    }

    // 页面加载时恢复状态
    restoreLastAnalysis();

    // 修改删除文件按钮的事件监听
    const deleteFileBtn = document.getElementById('deleteFile');
    if (deleteFileBtn) {
        deleteFileBtn.addEventListener('click', function() {
            // 清除文件输入
            fileInput.value = '';
            
            // 清除文件信息显示
            fileInfo.style.display = 'none';
            
            // 清除预览
            previewContainer.innerHTML = '<div class="empty-hint">暂无预览内容</div>';
            
            // 禁用分析按钮
            analyzeBtn.disabled = true;
            // 开启摄像头按钮
            videoBtn.disabled = false;

            // 清除结果
            resultContainer.innerHTML = '<div class="empty-hint">暂无识别结果</div>';

            // 清除本地存储中的相关数据
            localStorage.removeItem('currentFile');
            localStorage.removeItem('preview');
            localStorage.removeItem('lastResult');
        });
    }

    // 修改显示结果的函数
    function displayResults(result) {
        if (!result || !result.data) {
            resultContainer.innerHTML = '<div class="empty-hint">未获取到处理结果</div>';
            return;
        }

        // 只显示下载链接
        const resultHTML = `
            <div class="download-section">
                <h4>处理结果下载</h4>
                <a href="${result.data}" 
                   class="download-btn" 
                   target="_blank" 
                   download>
                    下载处理结果
                </a>
                <p class="download-hint">点击按钮下载处理后的文件</p>
            </div>
        `;

        resultContainer.innerHTML = resultHTML;
    }

    // 格式化文件大小
    function formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // 添加历史记录操作函数
    function viewRecord(button) {
        const row = button.closest('tr');
        const fileName = row.cells[1].textContent;
        const fileType = row.cells[2].textContent;
        const result = row.cells[3].textContent;
        
        alert(`查看记录：\n文件名：${fileName}\n文件类型：${fileType}\n识别结果：${result}`);
    }

    function deleteRecord(button) {
        if (confirm('确定要删除这条记录吗？')) {
            const row = button.closest('tr');
            row.remove();
        }
    }

    // 更新积分信息的函数
    async function updatePoints() {
        try {
            const username = localStorage.getItem('username');
            
            const { data: result } = await authFetch(`http://localhost:8082/points/update/${username}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            if (result.code !== 1) {
                throw new Error(result.msg);
            }
        } catch (error) {
            if (error.message !== '认证已过期') {
                console.error('更新积分失败:', error);
            }
        }
    }

    // 点击其他导航项时隐藏充值面板
    document.querySelectorAll('.nav-menu a').forEach(item => {
        item.addEventListener('click', function(e) {
            // 更新导航菜单active状态
            document.querySelectorAll('.nav-menu a').forEach(link => {
                link.classList.remove('active');
            });
            this.classList.add('active');
        });
    });
});