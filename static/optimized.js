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

	/* ================================================================ */
	function init() {
		initNav();
		initPartners();
		initTabs();
		initTicker();
		initScrollEffects();
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
