/*!
 * 移动端适配层脚本
 * ------------------------------------------------------------------
 * 配套 mobile.css 使用。不修改 aitecms.js / aitecms.css，只在其初始化
 * 完成后做「接管」，因此模板升级不受影响。
 *
 * 接管内容：
 *   1. 销毁整屏翻页 Swiper，恢复原生纵向滚动（长内容不再被裁切）；
 *   2. 补齐被销毁的懒加载：手动落地 data-src / data-background；
 *   3. 重建顶部菜单：点击平滑定位 + 滚动自动高亮 + 自动滚入可视区；
 *   4. 重绑 logo / 下箭头点击（原回调依赖已销毁的实例，会抛错）；
 *   5. 修正 about_box 的 autoHeight（模板误写为 autoheight，从未生效）；
 *   6. 用 IntersectionObserver 让各轮播「可见才自动播放」，省电省流量；
 *   7. 抽屉菜单加点击遮罩关闭。
 *
 * 桌面端（>991px 且非触摸）不会加 .is-mobile 类，本脚本直接退出。
 */
(function () {
	'use strict';

	/** 移动端断点，需与 mobile.css 的取向保持一致 */
	var MOBILE_MAX = 991;
	/** 固定导航条高度，需与 mobile.css 中 .window-head 高度一致 */
	var NAV_HEIGHT = 52;

	function isTouchDevice() {
		return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
	}

	function isMobileNow() {
		return window.innerWidth <= MOBILE_MAX;
	}

	/* ----------------------------------------------------------------
	 * 首帧判定：给 <html> 打标记，驱动 mobile.css 生效。
	 * 这段在脚本加载时立即执行（不等 DOMContentLoaded），尽量减少
	 * 「先渲染 PC 布局再跳变」的闪烁。
	 * -------------------------------------------------------------- */
	var mobileMode = isTouchDevice() || isMobileNow();
	var rootEl = document.documentElement;
	/* <head> 里的内联片段通常已加过该类，这里只做兜底，避免重复 */
	if (mobileMode && !/(^|\s)is-mobile(\s|$)/.test(rootEl.className)) {
		rootEl.className += (rootEl.className ? ' ' : '') + 'is-mobile';
	}

	/* 桌面端到此为止，不做任何接管 */
	if (!mobileMode) return;

	/* ---------------------------------------------------------------- */
	document.addEventListener('DOMContentLoaded', function () {
		takeover();
	});

	function takeover() {
		revealLazyMedia();
		teardownFullscreenSlider();
		fixAboutAutoHeight();
		rebindStaticClicks();
		buildMenuBehaviour();
		buildDrawerScrim();
		setupAutoplayOnView();
		setupViewportSwitch();
	}

	/* ----------------------------------------------------------------
	 * 1. 懒加载兜底
	 *    整屏翻页实例开启了 lazyLoading，新闻图与合作伙伴图都靠它把
	 *    data-src 落成 src。实例一旦销毁，这些图将永远不显示，因此
	 *    这里先手动全部落地。本站图片共 14 张且均为同目录本地资源，
	 *    全量加载成本很低。
	 * -------------------------------------------------------------- */
	function revealLazyMedia() {
		var i, el, src;

		var imgs = document.querySelectorAll('img[data-src]');
		for (i = 0; i < imgs.length; i++) {
			el = imgs[i];
			src = el.getAttribute('data-src');
			if (src) {
				el.setAttribute('src', src);
				el.removeAttribute('data-src');
				el.classList.add('swiper-lazy-loaded');
				el.classList.remove('swiper-lazy');
			}
		}

		var bgs = document.querySelectorAll('[data-background]');
		for (i = 0; i < bgs.length; i++) {
			el = bgs[i];
			src = el.getAttribute('data-background');
			/* 模板里这些属性多为空串，仅在有值时才写背景 */
			if (src) {
				el.style.backgroundImage = 'url("' + src + '")';
			}
			el.removeAttribute('data-background');
		}

		/* 清掉 Swiper 可能残留的预加载转圈 */
		var loaders = document.querySelectorAll('.swiper-lazy-preloader, .preloader');
		for (i = 0; i < loaders.length; i++) {
			if (loaders[i].parentNode) loaders[i].parentNode.removeChild(loaders[i]);
		}
	}

	/* ----------------------------------------------------------------
	 * 2. 销毁整屏翻页 Swiper，恢复原生滚动
	 *    destroy(true, true)：解绑事件、停自动播放、清理内联样式。
	 *    顶部菜单 <li> 是该实例的分页器生成的，destroy 只移除 active
	 *    类不删除节点，所以菜单 DOM 会保留下来供我们复用。
	 * -------------------------------------------------------------- */
	function teardownFullscreenSlider() {
		var box = window.window_box;
		if (!box || typeof box.destroy !== 'function') return;
		try {
			box.destroy(true, true);
		} catch (e) {
			/* 销毁失败不阻断后续接管，布局仍由 CSS 兜底 */
		}
		/* 置空，避免其它逻辑继续调用已失效的实例 */
		window.window_box = null;
	}

	/* ----------------------------------------------------------------
	 * 3. 修正方案区自动高度
	 *    模板写的是 autoheight（小写 h），Swiper 3.3.1 的参数名是
	 *    autoHeight，所以自动高度从未生效。方案区三篇长短差异很大，
	 *    开启后容器会贴合当前这篇的高度，不会留大片空白。
	 * -------------------------------------------------------------- */
	function fixAboutAutoHeight() {
		var box = window.about_box;
		if (!box || !box.params) return;
		box.params.autoHeight = true;
		if (typeof box.updateAutoHeight === 'function') {
			box.updateAutoHeight();
		}
	}

	/* ----------------------------------------------------------------
	 * 4. 重绑 logo 与下箭头
	 *    模板里这两个点击回调调用 window_box.slideTo / slideNext，
	 *    实例销毁后其内部引用已置空，再点会抛 TypeError。
	 *    这里用 off('click') 摘掉旧回调再绑新的。
	 * -------------------------------------------------------------- */
	function rebindStaticClicks() {
		var $ = window.jQuery || window.$;

		if ($ && $.fn && $.fn.off) {
			$('.head-left').off('click').on('click', function () {
				smoothScrollTo(0);
			});
			$('.banner-down').off('click').on('click', function () {
				var next = getSections()[1];
				if (next) smoothScrollTo(next.offsetTop - NAV_HEIGHT);
			});
			return;
		}

		/* 无 jQuery 时的兜底：直接覆盖内联行为 */
		var logo = document.querySelector('.head-left');
		if (logo) {
			logo.addEventListener('click', function () {
				smoothScrollTo(0);
			});
		}
		var down = document.querySelector('.banner-down');
		if (down) {
			down.addEventListener('click', function () {
				var next = getSections()[1];
				if (next) smoothScrollTo(next.offsetTop - NAV_HEIGHT);
			});
		}
	}

	/* ----------------------------------------------------------------
	 * 5. 顶部菜单：点击定位 + 滚动高亮 + 自动滚入可视区
	 * -------------------------------------------------------------- */
	function getSections() {
		return Array.prototype.slice.call(document.querySelectorAll('.window-bin'));
	}

	function getMenuItems() {
		return Array.prototype.slice.call(
			document.querySelectorAll('.window-head .visible-lg-block ul li')
		);
	}

	function smoothScrollTo(top) {
		var target = Math.max(0, top);
		if ('scrollBehavior' in document.documentElement.style) {
			window.scrollTo({ top: target, behavior: 'smooth' });
			return;
		}
		/* 老浏览器兜底 */
		var start = window.pageYOffset;
		var diff = target - start;
		var step = 0;
		var dur = 320;
		(function loop() {
			step += 16;
			var p = Math.min(1, step / dur);
			window.scrollTo(0, start + diff * (0.5 - Math.cos(p * Math.PI) / 2));
			if (step < dur) window.requestAnimationFrame(loop);
		})();
	}

	function buildMenuBehaviour() {
		var items = getMenuItems();
		var sections = getSections();
		if (!items.length || !sections.length) return;

		var scrollWrap = document.querySelector('.window-head .visible-lg-block');

		items.forEach(function (li, idx) {
			li.addEventListener('click', function () {
				var sec = sections[idx];
				if (!sec) return;
				var top = sec.getBoundingClientRect().top + window.pageYOffset - NAV_HEIGHT;
				smoothScrollTo(top);
			});
		});

		/* 把高亮项滚到菜单条中间，长菜单不至于点到看不见的项 */
		function centerItem(li) {
			if (!scrollWrap || !li) return;
			var target = li.offsetLeft - (scrollWrap.clientWidth - li.offsetWidth) / 2;
			try {
				scrollWrap.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
			} catch (e) {
				scrollWrap.scrollLeft = Math.max(0, target);
			}
		}

		var ticking = false;
		function onScroll() {
			if (ticking) return;
			ticking = true;
			window.requestAnimationFrame(function () {
				ticking = false;
				var active = findActiveIndex(sections);
				for (var i = 0; i < items.length; i++) {
					if (i === active) {
						if (!items[i].classList.contains('active')) {
							items[i].classList.add('active');
							centerItem(items[i]);
						}
					} else {
						items[i].classList.remove('active');
					}
				}
			});
		}

		window.addEventListener('scroll', onScroll, { passive: true });
		onScroll();
	}

	/** 取「顶边已越过导航条下沿」的最后一个板块作为当前栏目 */
	function findActiveIndex(sections) {
		var line = NAV_HEIGHT + 2;
		var idx = 0;
		for (var i = 0; i < sections.length; i++) {
			if (sections[i].getBoundingClientRect().top <= line) idx = i;
		}
		/* 滚到底时强制高亮最后一项 */
		if (window.innerHeight + window.pageYOffset >= document.body.scrollHeight - 4) {
			idx = sections.length - 1;
		}
		return idx;
	}

	/* ----------------------------------------------------------------
	 * 6. 抽屉菜单：加遮罩，点遮罩关闭
	 *    模板只有九宫格图标能开关抽屉，移动端没有「点空白处关闭」
	 *    的直觉，补上遮罩。
	 * -------------------------------------------------------------- */
	function buildDrawerScrim() {
		if (document.querySelector('.drawer-scrim')) return;

		var scrim = document.createElement('div');
		scrim.className = 'drawer-scrim';
		document.body.appendChild(scrim);

		var heading = document.querySelector('header[role=heading]');
		var main = document.querySelector('section[role=main]');
		var toggle = document.querySelector('.head-rights ol');

		function close() {
			if (toggle) toggle.classList.remove('active');
			if (heading) heading.classList.remove('active');
			if (main) main.classList.remove('active');
			document.body.classList.remove('drawer-open');
		}

		scrim.addEventListener('click', close);

		/* 跟随模板的开关状态同步 body 类，遮罩才能正确显隐 */
		if (toggle) {
			toggle.addEventListener('click', function () {
				document.body.classList.toggle('drawer-open');
			});
		}
	}

	/* ----------------------------------------------------------------
	 * 7. 轮播「可见才自动播放」
	 *    模板原本靠整屏翻页的 onSlideChangeStart 来切换各轮播的播放，
	 *    该回调随实例销毁而失效。改由可视性驱动：既保留了自动轮播
	 *    的体验，又避免 6 个轮播在移动端同时空转。
	 * -------------------------------------------------------------- */
	function setupAutoplayOnView() {
		var pairs = [
			{ sel: '.banner-box', inst: function () { return window.banner_slide; } },
			{ sel: '.banner-box', inst: function () { return window.banner_span; } },
			{ sel: '.case-box', inst: function () { return window.case_slide; } },
			{ sel: '.joint-box', inst: function () { return window.joint_slide; } },
			{ sel: '.worth-box', inst: function () { return window.worth_slide; } },
			{ sel: '.about-box', inst: function () { return window.about_box; } },
			{ sel: '.about-bottom', inst: function () { return window.about_slide; } }
		];

		if (!('IntersectionObserver' in window)) {
			/* 不支持就全部照常播放，不做优化 */
			return;
		}

		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				/* 同一容器可能挂多个实例（如 banner 主图 + 新闻滚动条） */
				var matched = pairs.filter(function (p) {
					return entry.target.matches(p.sel);
				});
				var play = entry.isIntersecting && entry.intersectionRatio > 0.25;
				matched.forEach(function (box) {
					var inst = box.inst();
					if (!inst) return;
					if (play) {
						if (typeof inst.startAutoplay === 'function') inst.startAutoplay();
					} else {
						if (typeof inst.stopAutoplay === 'function') inst.stopAutoplay();
					}
				});
			});
		}, { threshold: [0, 0.25, 0.6] });

		var seen = [];
		pairs.forEach(function (p) {
			if (seen.indexOf(p.sel) >= 0) return;
			seen.push(p.sel);
			var el = document.querySelector(p.sel);
			if (el) io.observe(el);
		});
	}

	/* ----------------------------------------------------------------
	 * 8. 跨端切换
	 *    整屏翻页实例已销毁，无法在运行时可靠地重建，因此当视口从
	 *    移动端跨到桌面端（或反向）时刷新一次，保证两端都是干净状态。
	 * -------------------------------------------------------------- */
	function setupViewportSwitch() {
		var wasMobile = true;
		var timer = null;

		window.addEventListener('resize', function () {
			if (timer) clearTimeout(timer);
			timer = setTimeout(function () {
				var nowMobile = isMobileNow();
				if (nowMobile !== wasMobile) {
					wasMobile = nowMobile;
					window.location.reload();
				}
			}, 400);
		});
	}
})();
