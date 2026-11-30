(function () {
	'use strict';

	var ENDPOINT_FALLBACK = '/api/agnes/v1/chat/completions';
	var MODEL_FALLBACK = 'sensenova-6.8-flash-lite';
	var TIMEOUT_MS = 30000;
	var MAX_HISTORY = 6;
	var MAX_KNOWLEDGE_CHARS = 2800;
	var history = [];

	function byId(id) {
		return document.getElementById(id);
	}

	function normalize(value) {
		return String(value || '').toLowerCase();
	}

	function parseRetryAfter(value) {
		if (!value) return 0;
		var seconds = parseInt(value, 10);
		if (!isNaN(seconds) && seconds > 0) return seconds;
		var timestamp = Date.parse(value);
		if (!isNaN(timestamp)) {
			return Math.max(1, Math.ceil((timestamp - Date.now()) / 1000));
		}
		return 0;
	}

	function getConfig() {
		var isMobile = !!byId('chatForm');
		return {
			isMobile: isMobile,
			icon: byId('chatIcon'),
			window: byId('chatWindow'),
			closeButton: byId('closeChat'),
			form: byId('chatForm'),
			input: byId(isMobile ? 'chatInput' : 'messageInput'),
			sendButton: byId('sendMessage'),
			messages: byId('chatMessages'),
			typing: byId(isMobile ? 'typing' : 'typingIndicator'),
			openClass: isMobile ? 'is-open' : 'active',
			userClass: isMobile ? 'user' : 'user-message',
			botClass: isMobile ? 'bot' : 'bot-message'
		};
	}

	function scoreChunk(chunk, question) {
		var query = normalize(question);
		var keywords = chunk.keywords || [];
		var score = 0;
		var i;

		for (i = 0; i < keywords.length; i++) {
			var keyword = normalize(keywords[i]);
			if (keyword && query.indexOf(keyword) >= 0) {
				score += keyword.length > 1 ? 3 : 1;
			}
		}

		var title = normalize(chunk.title || '');
		if (title && query.indexOf(title) >= 0) {
			score += 4;
		}

		var id = normalize(chunk.id || '');
		if (id && query.indexOf(id) >= 0) {
			score += 2;
		}

		return score;
	}

	function selectKnowledge(question) {
		var chunks = window.VUTC_KNOWLEDGE || [];
		var ranked = [];
		var result = [];
		var seen = {};
		var i;

		for (i = 0; i < chunks.length; i++) {
			var score = scoreChunk(chunks[i], question);
			if (score > 0) {
				ranked.push({ chunk: chunks[i], score: score });
			}
		}

		ranked.sort(function (a, b) {
			return b.score - a.score;
		});

		function add(chunk) {
			if (!chunk || seen[chunk.id]) return;
			seen[chunk.id] = true;
			result.push(chunk);
		}

		for (i = 0; i < chunks.length; i++) {
			if (chunks[i].always) add(chunks[i]);
		}

		for (i = 0; i < ranked.length && result.length < 4; i++) {
			add(ranked[i].chunk);
		}

		if (!result.length) {
			for (i = 0; i < chunks.length && result.length < 3; i++) {
				if (chunks[i].id === 'company' || chunks[i].id === 'business' || chunks[i].id === 'contact') {
					add(chunks[i]);
				}
			}
		}

		if (!result.length && chunks.length) {
			add(chunks[0]);
		}

		return result;
	}

	function buildKnowledgeText(question) {
		var chunks = selectKnowledge(question);
		var parts = [];
		var total = 0;

		for (var i = 0; i < chunks.length; i++) {
			var chunk = chunks[i];
			var part = '【' + (chunk.title || chunk.id || '资料') + '】' + (chunk.text || '');
			if (total + part.length > MAX_KNOWLEDGE_CHARS) break;
			parts.push(part);
			total += part.length;
		}

		return parts.join('\n');
	}

	function buildSystemPrompt(question) {
		return '你是维信联合科技官网智能客服。只能依据以下网站知识回答，用中文、2到4句话，先给结论再简要说明。' +
			'如果用户提到价格、交付周期、客户案例和资料不足无法确认时，建议拨打 19306300231 咨询。' +
			'\n【网站知识】\n' + buildKnowledgeText(question);
	}

	function pushHistory(role, content) {
		history.push({ role: role, content: content });
		if (history.length > MAX_HISTORY) {
			history = history.slice(-MAX_HISTORY);
		}
	}

	function buildMessages(question) {
		var messages = [{ role: 'system', content: buildSystemPrompt(question) }];

		for (var i = 0; i < history.length; i++) {
			messages.push({ role: history[i].role, content: history[i].content });
		}

		messages.push({ role: 'user', content: question });
		return messages;
	}

	function requestReply(question) {
		if (typeof fetch !== 'function') {
			return Promise.reject(new Error('FETCH_UNAVAILABLE'));
		}

		var aiConfig = window.VUTC_AI_CONFIG || {};
		var endpoint = aiConfig.endpoint || ENDPOINT_FALLBACK;
		var model = aiConfig.model || MODEL_FALLBACK;
		var controller = null;
		var options = {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				model: model,
				messages: buildMessages(question),
				stream: false,
				temperature: 0.3,
				max_tokens: 500
			})
		};

		if (typeof AbortController !== 'undefined') {
			controller = new AbortController();
			options.signal = controller.signal;
		}

		var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;

		function clearTimer() {
			if (timer) {
				clearTimeout(timer);
				timer = null;
			}
		}

		return fetch(endpoint, options).then(function (response) {
			clearTimer();
			if (!response.ok) {
				var error = new Error('HTTP_' + response.status);
				error.status = response.status;
				error.retryAfter = response.headers.get('Retry-After');
				throw error;
			}
			return response.json();
		}).then(function (data) {
			var choice = data && data.choices && data.choices[0];
			var content = choice && choice.message && choice.message.content;
			if (!content) {
				throw new Error('EMPTY_REPLY');
			}
			return String(content).trim();
		}, function (error) {
			clearTimer();
			throw error;
		});
	}

	function friendlyError(error) {
		var message = String((error && error.message) || error || '');

		if (message === 'AbortError' || (error && error.name === 'AbortError')) {
			return '请求超时，请稍后重试。您也可以拨打 19306300231 咨询。';
		}
		if (message === 'FETCH_UNAVAILABLE') {
			return '当前浏览器不支持智能助手，请升级浏览器后重试。';
		}
		if (message === 'EMPTY_REPLY') {
			return '智能助手没有返回有效内容，请稍后重试或拨打 19306300231 咨询。';
		}
		if (message === 'HTTP_401') {
			return '智能助手服务尚未完成认证，请联系网站管理员。';
		}
		if (message === 'HTTP_429') {
			var wait = parseRetryAfter(error && error.retryAfter);
			return wait > 0
				? 'AI 服务繁忙，请 ' + wait + ' 秒后再试。'
				: 'AI 服务繁忙，请稍后重试。';
		}
		if (message === 'HTTP_502') {
			return '智能助手上游服务暂时不可用，请稍后重试或拨打 19306300231 咨询。';
		}
		if (message.indexOf('HTTP_') === 0) {
			return '智能助手服务暂时不可用（' + message.slice(5) + '），请稍后重试。';
		}
		return '抱歉，智能助手暂时无法回复，请稍后重试或拨打 19306300231 咨询。';
	}

	function init() {
		var cfg = getConfig();
		var busy = false;
		var cooldownUntil = 0;

		if (!cfg.icon || !cfg.window || !cfg.messages) return;

		function setOpen(open) {
			cfg.window.classList.toggle(cfg.openClass, open);
			if (cfg.icon) cfg.icon.setAttribute('aria-expanded', open ? 'true' : 'false');
			if (open && cfg.input) cfg.input.focus();
		}

		function append(text, who) {
			var wrap = document.createElement('div');
			wrap.className = 'message ' + (who === 'user' ? cfg.userClass : cfg.botClass);
			var bubble = document.createElement('div');
			bubble.className = 'message-bubble';
			bubble.textContent = text;
			wrap.appendChild(bubble);
			cfg.messages.appendChild(wrap);
			cfg.messages.scrollTop = cfg.messages.scrollHeight;
		}

		function setBusy(value) {
			busy = value;
			if (cfg.input) cfg.input.disabled = value;
			var button = cfg.form ? cfg.form.querySelector('button[type="submit"]') : cfg.sendButton;
			if (button) button.disabled = value;
			if (cfg.typing) {
				cfg.typing.classList.toggle('is-on', value);
				if (!cfg.isMobile) cfg.typing.style.display = value ? 'block' : 'none';
				cfg.typing.setAttribute('aria-hidden', value ? 'false' : 'true');
			}
		}

		function submit(rawText) {
			var question = String(rawText || '').trim();
			if (!question || busy) return;

			if (Date.now() < cooldownUntil) {
				append('AI 服务繁忙，请 ' + Math.ceil((cooldownUntil - Date.now()) / 1000) + ' 秒后再试。', 'bot');
				return;
			}

			append(question, 'user');
			pushHistory('user', question);
			if (cfg.input) cfg.input.value = '';
			setBusy(true);

			requestReply(question).then(function (reply) {
				setBusy(false);
				append(reply, 'bot');
				pushHistory('assistant', reply);
			}, function (error) {
				setBusy(false);
				if (error && error.status === 429) {
					var wait = parseRetryAfter(error.retryAfter) || 60;
					cooldownUntil = Date.now() + wait * 1000;
				}
				append(friendlyError(error), 'bot');
			});
		}

		cfg.icon.addEventListener('click', function () {
			setOpen(!cfg.window.classList.contains(cfg.openClass));
		});

		if (cfg.closeButton) {
			cfg.closeButton.addEventListener('click', function () { setOpen(false); });
		}

		document.addEventListener('keydown', function (event) {
			if (event.key === 'Escape' || event.keyCode === 27) setOpen(false);
		});

		if (cfg.form) {
			cfg.form.addEventListener('submit', function (event) {
				event.preventDefault();
				submit(cfg.input ? cfg.input.value : '');
			});
		} else {
			if (cfg.sendButton) {
				cfg.sendButton.addEventListener('click', function () {
					submit(cfg.input ? cfg.input.value : '');
				});
			}
			if (cfg.input) {
				cfg.input.addEventListener('keydown', function (event) {
					if (event.key === 'Enter' || event.keyCode === 13) {
						event.preventDefault();
						submit(cfg.input.value);
					}
				});
			}
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
