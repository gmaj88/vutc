/*!
 * optimized.js — 维信联合科技官网 · 轻量交互层
 * ------------------------------------------------------------------
 * 无第三方依赖（不依赖 jQuery / Swiper / CMS 模板脚本），只负责：
 *   1. 移动导航抽屉（开关 / 遮罩关闭 / ESC / 滚动高亮）
 *   2. 合作伙伴 Logo 墙渲染（保留原 10 张图片）
 *   3. 解决方案 Tab 切换（键盘方向键可操作）
 *   4. 新闻滚动条逐条轮播
 *   5. 滚动进度条 / 返回顶部 / 滚动进入动画
 *   6. 智能助手对话窗（本地规则应答，无后端）
 * 所有 DOM 查询均做空值保护，便于按需删减页面区块。
 */
(function () {
	'use strict';

	var $ = function (sel, root) { return (root || document).querySelector(sel); };
	var $$ = function (sel, root) {
		return Array.prototype.slice.call((root || document).querySelectorAll(sel));
	};

	/* ================================================================
	 * 1. 移动导航抽屉
	 * ================================================================ */
	function initNav() {
		var toggle = $('#navToggle');
		var nav = $('#mobileNav');
		var mask = $('#navMask');
		if (!toggle || !nav) return;

		function close() {
			nav.classList.remove('is-open');
			if (mask) mask.classList.remove('is-open');
			toggle.setAttribute('aria-expanded', 'false');
			toggle.setAttribute('aria-label', '打开导航菜单');
			document.body.style.overflow = '';
		}
		function open() {
			nav.classList.add('is-open');
			if (mask) mask.classList.add('is-open');
			toggle.setAttribute('aria-expanded', 'true');
			toggle.setAttribute('aria-label', '关闭导航菜单');
			document.body.style.overflow = 'hidden';
		}

		toggle.addEventListener('click', function () {
			if (nav.classList.contains('is-open')) close(); else open();
		});
		if (mask) mask.addEventListener('click', close);
		$$('a', nav).forEach(function (a) { a.addEventListener('click', close); });
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape') close();
		});

		/* 桌面视口变化时复位，避免抽屉残留 */
		window.addEventListener('resize', function () {
			if (window.innerWidth >= 900) close();
		});

		initScrollSpy();
	}

	/* 导航高亮：当前可视区块对应的菜单项 */
	function initScrollSpy() {
		var links = $$('.nav-list a, .mobile-nav a');
		if (!links.length) return;

		var map = links
			.map(function (a) {
				var id = (a.getAttribute('href') || '').replace('#', '');
				return { a: a, sec: id ? document.getElementById(id) : null };
			})
			.filter(function (x) { return x.sec; });
		if (!map.length) return;

		var ticking = false;
		function update() {
			ticking = false;
			var line = window.innerHeight * 0.35;
			var activeIdx = 0;
			map.forEach(function (x, i) {
				if (x.sec.getBoundingClientRect().top <= line) activeIdx = i;
			});
			/* 触底时高亮最后一项 */
			if (window.innerHeight + window.pageYOffset >= document.body.scrollHeight - 4) {
				activeIdx = map.length - 1;
			}
			links.forEach(function (a) { a.classList.remove('is-active'); });
			if (map[activeIdx]) map[activeIdx].a.classList.add('is-active');
		}
		window.addEventListener('scroll', function () {
			if (ticking) return;
			ticking = true;
			window.requestAnimationFrame(update);
		}, { passive: true });
		update();
	}

	/* ================================================================
	 * 2. 合作伙伴 Logo 墙
	 * ================================================================ */
	function initPartners() {
		var grid = $('#partnerGrid');
		if (!grid) return;
		var html = '';
		for (var i = 1; i <= 10; i++) {
			html += '<div class="partner-logo reveal"><img src="./static/c' + i +
				'.jpg" alt="合作伙伴 ' + i + '" loading="lazy"></div>';
		}
		grid.innerHTML = html;
	}

	/* ================================================================
	 * 3. 解决方案 Tab（含键盘左右方向键）
	 * ================================================================ */
	function initTabs() {
		var tabs = $$('.tab');
		if (!tabs.length) return;

		function select(tab) {
			tabs.forEach(function (t) {
				var on = t === tab;
				t.setAttribute('aria-selected', on ? 'true' : 'false');
				t.tabIndex = on ? 0 : -1;
				var panel = document.getElementById(t.getAttribute('aria-controls'));
				if (panel) panel.classList.toggle('is-active', on);
			});
		}

		tabs.forEach(function (tab, idx) {
			tab.tabIndex = idx === 0 ? 0 : -1;
			tab.addEventListener('click', function () { select(tab); });
			tab.addEventListener('keydown', function (e) {
				var next = null;
				if (e.key === 'ArrowRight') next = tabs[(idx + 1) % tabs.length];
				if (e.key === 'ArrowLeft') next = tabs[(idx - 1 + tabs.length) % tabs.length];
				if (next) { e.preventDefault(); select(next); next.focus(); }
			});
		});
	}

	/* ================================================================
	 * 4. 新闻滚动条
	 * ================================================================ */
	function initTicker() {
		var track = $('#tickerTrack');
		if (!track) return;
		var items = $$('a', track);
		if (!items.length) return;

		var idx = 0;
		items.forEach(function (a, i) { a.classList.toggle('is-active', i === idx); });
		if (items.length < 2) return;

		setInterval(function () {
			items[idx].classList.remove('is-active');
			idx = (idx + 1) % items.length;
			items[idx].classList.add('is-active');
		}, 3500);
	}

	/* ================================================================
	 * 5. 滚动进度 / 返回顶部 / 进入动画
	 * ================================================================ */
	function initScrollEffects() {
		var bar = $('#scrollProgress');
		var backtop = $('#backtop');
		var ticking = false;

		function update() {
			ticking = false;
			var scrollTop = window.pageYOffset || document.documentElement.scrollTop;
			var height = document.documentElement.scrollHeight - window.innerHeight;
			if (bar) bar.style.width = (height > 0 ? (scrollTop / height) * 100 : 0) + '%';
			if (backtop) backtop.classList.toggle('is-visible', scrollTop > 400);
		}
		window.addEventListener('scroll', function () {
			if (ticking) return;
			ticking = true;
			window.requestAnimationFrame(update);
		}, { passive: true });
		update();

		if (backtop) {
			backtop.addEventListener('click', function () {
				if ('scrollBehavior' in document.documentElement.style) {
					window.scrollTo({ top: 0, behavior: 'smooth' });
				} else {
					window.scrollTo(0, 0);
				}
			});
		}

		/* 进入视口才播放动画，且只播一次 */
		var reveals = $$('.reveal');
		if (!reveals.length) return;
		if (!('IntersectionObserver' in window)) {
			reveals.forEach(function (el) { el.classList.add('is-in'); });
			return;
		}
		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (entry.isIntersecting) {
					entry.target.classList.add('is-in');
					io.unobserve(entry.target);
				}
			});
		}, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
		reveals.forEach(function (el) { io.observe(el); });
	}

	/* ================================================================
	 * 6. 智能助手（本地规则应答，无后端）
	 * ================================================================ */
	function initChat() {
		var icon = $('#chatIcon');
		var win = $('#chatWindow');
		if (!icon || !win) return;
		var closeBtn = $('#closeChat');
		var form = $('#chatForm');
		var input = $('#chatInput');
		var messages = $('#chatMessages');
		var typing = $('#typing');

		function setOpen(open) {
			win.classList.toggle('is-open', open);
			icon.setAttribute('aria-expanded', open ? 'true' : 'false');
			if (open && input) input.focus();
		}
		icon.addEventListener('click', function () { setOpen(!win.classList.contains('is-open')); });
		if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape') setOpen(false);
		});

		function reply(text) {
			var t = text.toLowerCase();
			if (/价格|报价|多少钱|费用/.test(t)) return '定制开发价格取决于功能范围与交付周期，留下联系方式后我们会在 1 个工作日内为您提供详细报价。';
			if (/电话|联系|微信|qq/.test(t)) return '您可以拨打 19306300231，或发送邮件至 server@mails.gmaj.com.cn，我们 7×24 小时响应。';
			if (/app|小程序|安卓|ios/.test(t)) return '我们提供 Android / iOS 原生及跨平台 APP、多平台小程序定制开发，覆盖电商、办公、社交等场景。';
			if (/ai|人工智能|智能客服|大模型/.test(t)) return '我们提供智能客服、私有知识库与本地化大模型应用，让 AI 融入企业实际业务流程。';
			if (/安全|等保|脱敏|合规/.test(t)) return '我们的文件安全管理系统支持 RBAC 细粒度权限、智能脱敏与全链路审计，符合等保 2.0 要求。';
			if (/公司|关于|地址/.test(t)) return '维信联合科技位于深圳华强北路 4002 号，是国家级高新技术企业，15 年专注企业级软件定制开发。';
			return '感谢咨询！我可以介绍业务能力、解决方案、开发报价与安全合规，也可以帮您转接人工电话咨询。';
		}

		function append(text, who) {
			var wrap = document.createElement('div');
			wrap.className = 'message ' + who;
			var bubble = document.createElement('div');
			bubble.className = 'message-bubble';
			bubble.textContent = text;
			wrap.appendChild(bubble);
			messages.appendChild(wrap);
			messages.scrollTop = messages.scrollHeight;
		}

		if (form) {
			form.addEventListener('submit', function (e) {
				e.preventDefault();
				var text = (input.value || '').trim();
				if (!text) return;
				append(text, 'user');
				input.value = '';
				if (typing) typing.classList.add('is-on');
				window.setTimeout(function () {
					if (typing) typing.classList.remove('is-on');
					append(reply(text), 'bot');
				}, 650);
			});
		}
	}

	/* ================================================================ */
	function init() {
		initNav();
		initPartners();
		initTabs();
		initTicker();
		initScrollEffects();
		initChat();
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
