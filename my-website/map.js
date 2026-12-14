(async function () {
    'use strict';
    const locations = [
        {
            name: "云南大学会泽院",
            lat: 25.058,
            lng: 102.704,
            // 专属心得 (150字左右占位)
            text: "【会泽院心得】拾级而上，会泽院厚重的石阶仿佛诉说着百年云大的红色血脉。这里曾是爱国师生集会、传播新思想的阵地，墙上的弹孔痕迹虽已修补，但精神不朽。站在露台眺望昆明，我仿佛听到抗战时期激昂的演讲声。作为新时代青年，我们更应铭记历史，将红色基因融入学业。"
        },
        {
            name: "云南大学至公堂",
            lat: 25.059,
            lng: 102.703,
            text: "【至公堂心得】至公堂，取“至公无私”之意，却在革命年代成为追求民族公义的起点。闻一多先生最后一次演讲就在此地。今天，堂前松柏苍翠，室内陈列着民主运动史料。我静坐片刻，想象当年热血沸腾的场景，更加懂得和平的来之不易。吾辈当自强。"
        },
        {
            name: "云南起义纪念馆",
            lat: 25.045,
            lng: 102.710,
            text: "【起义纪念馆心得】穿过翠湖，起义纪念馆（卢汉公馆）以法式建筑见证云南和平起义的关键时刻。馆内复原的电报室、会议室让人身临其境。1949年12月9日，卢汉在这里宣布起义，云南得以完整回归。今天的和平离不开每一次关键抉择，我们要珍惜统一，反对分裂。"
        },
        {
            name: "朱德旧居",
            lat: 25.046,
            lng: 102.706,
            text: "【朱德旧居心得】位于红花巷的小院，是朱德在云南的居所。简陋的起居室、书房，映射出一代元戎的简朴。墙上照片记录了朱德从云南讲武堂走向革命的道路。他自述‘革命到底’的誓言令人动容。作为后来人，我们要学习他的坚定信仰，将个人理想融入国家发展。"
        }
    ];
    const carouselImages = ['assets/placeholder-1.svg', 'assets/placeholder-2.svg', 'assets/placeholder-3.svg'];
    const mapElement = document.getElementById('map');
    const status = document.getElementById('map-status');
    const directory = document.getElementById('location-directory');
    const sources = [
        'https://unpkg.com/leaflet@1.9.4/dist/',
        'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/'
    ];
    const integrity = {
        css: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',
        js: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
    };
    let map;
    let layer;
    let initialized = false;
    let tileTimer;
    function showStatus(message) {
        status.textContent = message;
        status.hidden = !message;
    }
    function degrade(message) {
        clearTimeout(tileTimer);
        if (map) {
            try { map.remove(); } catch (error) { console.warn(error); }
        }
        map = null;
        mapElement.hidden = true;
        directory.open = true;
        showStatus(message + ' 可在下方继续浏览研学地点与心得。');
    }

    // 独立加载 JS / CSS；单个资源失败或超时后尝试下一个源。
    function loadAsset(url, kind) {
        return new Promise(function (resolve, reject) {
            const node = document.createElement(kind === 'css' ? 'link' : 'script');
            let done = false;
            const timer = setTimeout(function () { finish(false); }, 6000);
            function finish(ok) {
                if (done) return;
                done = true;
                clearTimeout(timer);
                node.onload = node.onerror = null;
                if (!ok) {
                    node.remove();
                    reject(new Error('资源不可用: ' + url));
                } else resolve();
            }
            node.integrity = integrity[kind];
            node.crossOrigin = 'anonymous';
            node.onload = function () {
                finish(kind === 'css' || (window.L && typeof window.L.map === 'function' && window.L.version === '1.9.4'));
            };
            node.onerror = function () { finish(false); };
            if (kind === 'css') {
                node.rel = 'stylesheet';
                node.href = url;
            } else {
                node.src = url;
            }
            document.head.appendChild(node);
        });
    }
    async function loadWithFallback(kind) {
        for (const source of sources) {
            try {
                await loadAsset(source + 'leaflet.' + kind, kind);
                return true;
            } catch (error) {
                console.warn(error.message);
            }
        }
        return false;
    }

    function renderDirectory() {
        const list = document.getElementById('location-list');
        for (const location of locations) {
            const article = document.createElement('article');
            const heading = document.createElement('h3');
            heading.textContent = location.name;
            const image = document.createElement('img');
            image.src = carouselImages[0];
            image.alt = location.name + '照片占位，非实拍';
            image.loading = 'lazy';
            image.addEventListener('error', function () { image.hidden = true; });
            const paragraph = document.createElement('p');
            paragraph.textContent = location.text;
            article.append(heading, image, paragraph);
            list.appendChild(article);
        }
    }

    function createPopupContent(locationData, imgUrls) {
        // 创建外层容器
        var container = document.createElement('div');
        container.className = 'popup-content';

        // 标题
        var title = document.createElement('h4');
        title.className = 'popup-title';
        title.innerText = locationData.name;
        container.appendChild(title);

        // --- 轮播结构 ---
        var carouselDiv = document.createElement('div');
        carouselDiv.className = 'carousel-container';

        var imgEl = document.createElement('img');
        imgEl.className = 'carousel-img';
        imgEl.src = imgUrls[0];  // 默认第一张
        imgEl.alt = locationData.name + '研学照片占位';
        imgEl.addEventListener('error', function () {
            if (imgEl.getAttribute('src') !== 'assets/placeholder-1.svg') imgEl.src = 'assets/placeholder-1.svg';
            else { imgEl.hidden = true; }
        });
        imgEl.addEventListener('load', function () { imgEl.hidden = false; });
        carouselDiv.appendChild(imgEl);

        // 左箭头
        var leftBtn = document.createElement('button');
        leftBtn.type = 'button';
        leftBtn.className = 'carousel-btn prev-btn';
        leftBtn.innerHTML = '‹';
        leftBtn.setAttribute('aria-label', '上一张');
        carouselDiv.appendChild(leftBtn);

        // 右箭头
        var rightBtn = document.createElement('button');
        rightBtn.type = 'button';
        rightBtn.className = 'carousel-btn next-btn';
        rightBtn.innerHTML = '›';
        rightBtn.setAttribute('aria-label', '下一张');
        carouselDiv.appendChild(rightBtn);

        container.appendChild(carouselDiv);

        // --- 视频嵌入 (iframe占位，注释说明可替换) ---
        var videoDiv = document.createElement('div');
        videoDiv.className = 'video-placeholder';
        // 使用iframe srcdoc展示提示文字，完全可替换为真实视频嵌入
        var iframe = document.createElement('iframe');
        iframe.srcdoc = '<html style="background:#eadbcb; display: flex; align-items: center; justify-content: center; height: 100%; font-family: Georgia; color: #6A0D0D; padding: 8px; box-sizing: border-box;"><div style="text-align: center;">📽️ 此处预留视频嵌入<br>（替换为真实研学视频链接）<br><span style="font-size:0.8rem;">iframe占位符</span></div></html>';
        iframe.title = "视频占位，可替换实际链接";
        videoDiv.appendChild(iframe);
        container.appendChild(videoDiv);

        // --- 滚动文本框 (心得体会) ---
        var scrollBox = document.createElement('div');
        scrollBox.className = 'scroll-text';
        scrollBox.innerText = locationData.text;  // 专属心得
        container.appendChild(scrollBox);

        // 返回容器和需要操作的元素，以便绑定事件 (我们直接在后续绑定)
        return {
            container: container,
            img: imgEl,
            leftBtn: leftBtn,
            rightBtn: rightBtn,
            imageList: imgUrls
        };
    }


    function initializeMap(L) {
        if (initialized) return;
        initialized = true;
        map = L.map(mapElement).setView([25.052, 102.705], 14);
        // 使用 CSS / HTML 标记，不再依赖 CDN 的 marker PNG。
        const icon = L.divIcon({className: 'study-marker', html: '<span aria-hidden="true">●</span>', iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14]});
        layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        });
        let failures = 0;
        let successes = 0;
        layer.on('loading', function () {
            failures = 0;
            successes = 0;
            clearTimeout(tileTimer);
            tileTimer = setTimeout(function () {
                showStatus('地图底图加载较慢，可先查看地点标记或下方研学资料。');
            }, 10000);
        });
        layer.on('tileerror', function () {
            failures++;
            showStatus('部分地图底图加载失败，地点标记与研学资料仍可使用。');
        });
        layer.on('tileload', function () { successes++; });
        layer.on('load', function () {
            clearTimeout(tileTimer);
            showStatus(failures ? (successes ? '部分地图底图加载失败，地点标记仍可使用。' : '地图底图暂不可用，地点标记与下方研学资料仍可使用。') : '');
        });
        showStatus('');
        layer.addTo(map);

        locations.forEach(function(loc) {
            // 创建标记 (Leaflet使用[lat, lng])
            var marker = L.marker([loc.lat, loc.lng], {icon: icon, title: loc.name, alt: loc.name}).addTo(map);
    
            // 初始化popup (先给一个空内容，稍后在popupopen时填充)
            marker.bindPopup('', {
                maxWidth: Math.min(380, Math.max(120, document.getElementById('map').clientWidth - 80)),
                minWidth: 120,
                className: 'custom-red-popup'
            });
    
            // 监听popup打开事件
            marker.on('popupopen', function(event) {
                var popup = event.popup;
                // 生成包含轮播等元素的DOM结构 (每次打开重新生成以保证索引重置)
                var popupElements = createPopupContent(loc, carouselImages);  // 如果每个地点图片不同，可传入不同数组
                var container = popupElements.container;
                var imgEl = popupElements.img;
                var leftBtn = popupElements.leftBtn;
                var rightBtn = popupElements.rightBtn;
                var imageUrls = popupElements.imageList;
    
                // 当前索引 (从0开始)
                var currentIndex = 0;
    
                // 绑定箭头事件 (使用闭包保存正确的imgEl和索引)
                leftBtn.addEventListener('click', function(e) {
                    e.stopPropagation();  // 防止冒泡到地图
                    currentIndex = (currentIndex - 1 + imageUrls.length) % imageUrls.length;
                    imgEl.src = imageUrls[currentIndex];
                });
    
                rightBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    currentIndex = (currentIndex + 1) % imageUrls.length;
                    imgEl.src = imageUrls[currentIndex];
                });
    
                // 将构建好的DOM设置给popup
                popup.setContent(container);
            });
    
            // 可选：添加一些默认的tooltip（鼠标悬停显示名称）
            marker.bindTooltip(loc.name, { permanent: false, direction: 'top' });
        });
    
    
        const bounds = L.latLngBounds(locations.map(function (loc) { return [loc.lat, loc.lng]; }));
        map.fitBounds(bounds.pad(0.15), {maxZoom: 15});
    }
    renderDirectory();
    showStatus('正在加载地图组件…');
    try {
        const results = await Promise.all([loadWithFallback('css'), loadWithFallback('js')]);
        if (!results.every(Boolean)) {
            degrade('地图组件加载失败（JS 或 CSS 不可用）。');
            return;
        }
        initializeMap(window.L);
    } catch (error) {
        console.error('地图初始化失败', error);
        degrade('地图初始化失败。');
    }
})();
