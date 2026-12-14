# 地图回归测试

在仓库根目录运行：

```sh
npm install --no-save playwright@1.51.1 leaflet@1.9.4
npx playwright install chromium
node tests/map-browser.cjs
```

测试通过 Playwright 启动 Chromium，使用真实 Leaflet 1.9.4 npm 发行文件拦截 CDN 请求，模拟主 CDN 故障、CSS/JS 分别全部失效、底图故障及移动端。地图瓦片用测试图片替代，不访问真实瓦片服务。部署后仍需在目标网络手动验证真实 CDN、底图和手机浏览器。

当前网页照片均为本地 SVG 占位，非研学实拍；拿到真实照片后替换 assets 中相应文件。Leaflet 采用 unpkg / jsDelivr 双源及完整性校验，两个 CDN 都不可用时显示地点资料列表。
