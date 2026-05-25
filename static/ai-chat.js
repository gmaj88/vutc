// OpenRouter API 配置 - 请设置你的 API Key
// 方式1: 在浏览器控制台执行: window.OPENROUTER_API_KEY = '你的key'
// 方式2: 在这行直接替换（注意: 公开仓库中不要提交真实密钥）
const OPENROUTER_API_KEY = window.OPENROUTER_API_KEY || '';

document.addEventListener('DOMContentLoaded', function() {
	// DOM元素
	const chatIcon = document.getElementById('chatIcon');
	const chatWindow = document.getElementById('chatWindow');
	const closeChat = document.getElementById('closeChat');
	const chatMessages = document.getElementById('chatMessages');
	const messageInput = document.getElementById('messageInput');
	const sendMessage = document.getElementById('sendMessage');
	const typingIndicator = document.getElementById('typingIndicator');
	const chatHeader = document.getElementById('chatHeader');

	// 聊天状态
	let isChatOpen = false;

	// 切换聊天窗口显示/隐藏
	chatIcon.addEventListener('click', () => {
		isChatOpen = !isChatOpen;
		if (isChatOpen) {
			chatWindow.classList.add('active');
			messageInput.focus();
		} else {
			chatWindow.classList.remove('active');
		}
	});

	// 关闭聊天窗口
	closeChat.addEventListener('click', () => {
		isChatOpen = false;
		chatWindow.classList.remove('active');
	});

	// 发送消息
	function sendUserMessage() {
		const message = messageInput.value.trim();
		if (message === '') return;

		// 添加用户消息
		addMessage(message, 'user');
		messageInput.value = '';

		// 显示输入指示器
		typingIndicator.style.display = 'block';
		scrollToBottom();

		// 模拟API调用延迟
		setTimeout(() => {
			// 隐藏输入指示器
			typingIndicator.style.display = 'none';

			// 获取AI回复
			getAIResponse(message);
		}, 1000);
	}

	// 发送按钮点击事件
	sendMessage.addEventListener('click', sendUserMessage);

	// 输入框回车事件
	messageInput.addEventListener('keypress', (e) => {
		if (e.key === 'Enter') {
			sendUserMessage();
		}
	});

	// 添加消息到聊天窗口
	function addMessage(text, sender) {
		const messageDiv = document.createElement('div');
		messageDiv.className = `message ${sender}-message`;

		const bubbleDiv = document.createElement('div');
		bubbleDiv.className = 'message-bubble';
		bubbleDiv.textContent = text;

		messageDiv.appendChild(bubbleDiv);
		chatMessages.appendChild(messageDiv);

		scrollToBottom();
	}

	// 滚动到底部
	function scrollToBottom() {
		chatMessages.scrollTop = chatMessages.scrollHeight;
	}

	// 模拟AI回复
	function getAIResponse(userMessage) {
		// 在实际应用中，这里应该调用ModelScope API
		// 这里使用模拟回复
		let response = "抱歉，我目前只是一个演示版本。在实际应用中，这里会调用ModelScope API来生成智能回复。";

		// 简单关键词匹配
		const lowerMessage = userMessage.toLowerCase();

		if (lowerMessage.includes('你好') || lowerMessage.includes('hello') || lowerMessage.includes('hi')) {
			response = "你好！很高兴与您对话。有什么我可以帮助您的吗？";
		} else if (lowerMessage.includes('功能') || lowerMessage.includes('做什么')) {
			response = "我可以回答各种问题、提供信息、协助解决问题，或者只是与您聊天。请告诉我您需要什么帮助！";
		} else if (lowerMessage.includes('时间')) {
			const now = new Date();
			response = `现在是 ${now.toLocaleString('zh-CN')}。`;
		} else {
			response = sendChat(lowerMessage)
		}

		// 使用逐字显示效果
		typeMessage(response, 'bot');
	}
	
	async function sendChat(prompt) {
		fetch('https://openrouter.ai/api/v1/chat/completions', {
		    method: 'POST',
		    headers: {
		        'Content-Type': 'application/json',
		        Authorization: 'Bearer ' + OPENROUTER_API_KEY
		    },
		    body: JSON.stringify({model:"minimax/minimax-m2:free", messages: [
		    {
		        role: 'user',
		        content: prompt,
		    },
		    ],})
		})
		.then(response => response.json())
		.then(data => {
		    console.log('ok:', data.choices[0].message.content);
			return data.choices[0].message.content
		})
		.catch(error => {
		    console.error('Error:', error);
		});
	}

// 流式调用
async function sendChatMessage(messages) {
    try {
        const response = await fetch('http://localhost:5000/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                messages: messages
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Request failed:', error);
        throw error;
    }
}

	// 逐字显示消息
	function typeMessage(text, sender) {
		const messageDiv = document.createElement('div');
		messageDiv.className = `message ${sender}-message`;

		const bubbleDiv = document.createElement('div');
		bubbleDiv.className = 'message-bubble';

		messageDiv.appendChild(bubbleDiv);
		chatMessages.appendChild(messageDiv);

		let index = 0;
		const cursor = document.createElement('span');
		cursor.className = 'cursor';
		bubbleDiv.appendChild(cursor);

		const typeInterval = setInterval(() => {
			if (index < text.length) {
				// 移除光标
				if (cursor.parentNode) {
					cursor.remove();
				}

				// 添加新字符
				bubbleDiv.textContent += text.charAt(index);

				// 重新添加光标
				bubbleDiv.appendChild(cursor);

				index++;
				scrollToBottom();
			} else {
				// 完成打字，移除光标
				cursor.remove();
				clearInterval(typeInterval);
			}
		}, 50); // 调整这个值可以改变打字速度
	}

	// 优化后的拖拽功能
	function makeElementDraggable(element) {
		let isDragging = false;
		let currentX;
		let currentY;
		let initialX;
		let initialY;
		let xOffset = 0;
		let yOffset = 0;

		element.addEventListener("mousedown", dragStart);
		document.addEventListener("mouseup", dragEnd);
		document.addEventListener("mousemove", drag);

		function dragStart(e) {
			initialX = e.clientX - xOffset;
			initialY = e.clientY - yOffset;

			if (e.target === element || e.target === chatHeader) {
				isDragging = true;
				element.classList.add('dragging');
			}
		}

		function dragEnd(e) {
			initialX = currentX;
			initialY = currentY;

			isDragging = false;
			element.classList.remove('dragging');
		}

		function drag(e) {
			if (isDragging) {
				e.preventDefault();

				currentX = e.clientX - initialX;
				currentY = e.clientY - initialY;

				xOffset = currentX;
				yOffset = currentY;

				setTranslate(currentX, currentY, element);
			}
		}

		function setTranslate(xPos, yPos, el) {
			el.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
		}
	}

	// 使聊天窗口和图标可拖拽
	makeElementDraggable(chatWindow);
	makeElementDraggable(chatIcon);

	// 初始化
	scrollToBottom();
});