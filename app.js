const HKO_BASE = "https://data.weather.gov.hk/weatherAPI/opendata/weather.php";
const BUS_ETA_URL =
  "https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/001293/2X";
const REFRESH_INTERVAL_MS = 60_000;

const stations = [
  { name: "香港天文台", lat: 22.3019, lon: 114.1742 },
  { name: "京士柏", lat: 22.3119, lon: 114.1728 },
  { name: "香港公園", lat: 22.2783, lon: 114.1622 },
  { name: "筲箕灣", lat: 22.2796, lon: 114.2306 },
  { name: "跑馬地", lat: 22.2705, lon: 114.1838 },
  { name: "黃竹坑", lat: 22.2477, lon: 114.1738 },
  { name: "赤柱", lat: 22.2142, lon: 114.2187 },
  { name: "觀塘", lat: 22.3186, lon: 114.2247 },
  { name: "九龍城", lat: 22.335, lon: 114.1847 },
  { name: "黃大仙", lat: 22.3399, lon: 114.2055 },
  { name: "深水埗", lat: 22.3359, lon: 114.1368 },
  { name: "啟德跑道公園", lat: 22.3047, lon: 114.2161 },
  { name: "將軍澳", lat: 22.3158, lon: 114.2555 },
  { name: "沙田", lat: 22.4025, lon: 114.21 },
  { name: "大埔", lat: 22.4461, lon: 114.1789 },
  { name: "大美督", lat: 22.4713, lon: 114.239 },
  { name: "西貢", lat: 22.3757, lon: 114.2743 },
  { name: "荃灣城門谷", lat: 22.3756, lon: 114.1267 },
  { name: "青衣", lat: 22.348, lon: 114.109 },
  { name: "屯門", lat: 22.3917, lon: 113.9767 },
  { name: "元朗公園", lat: 22.44, lon: 114.0183 },
  { name: "流浮山", lat: 22.4689, lon: 113.9836 },
  { name: "石崗", lat: 22.4361, lon: 114.0847 },
  { name: "打鼓嶺", lat: 22.5286, lon: 114.1567 },
  { name: "長洲", lat: 22.2011, lon: 114.0267 },
  { name: "赤鱲角", lat: 22.3094, lon: 113.9219 },
];

const weatherCategories = {
  sunny: { icon: "☀️", label: "天晴" },
  "partly-sunny": { icon: "⛅", label: "有陽光" },
  cloudy: { icon: "☁️", label: "多雲" },
  overcast: { icon: "☁️", label: "天陰" },
  rain: { icon: "🌧️", label: "下雨" },
  thunderstorm: { icon: "⛈️", label: "雷雨" },
  windy: { icon: "💨", label: "大風" },
  foggy: { icon: "🌫️", label: "有霧" },
};

const elements = {
  clock: document.querySelector("#clock"),
  dateLabel: document.querySelector("#dateLabel"),
  peppaCharacter: document.querySelector("#peppaCharacter"),
  temperature: document.querySelector("#temperature"),
  stationName: document.querySelector("#stationName"),
  weatherSummary: document.querySelector("#weatherSummary"),
  forecast: document.querySelector("#forecast"),
  warningBox: document.querySelector("#warningBox"),
  warningBadges: document.querySelector("#warningBadges"),
  etaList: document.querySelector("#etaList"),
  lastUpdated: document.querySelector("#lastUpdated"),
  refreshButton: document.querySelector("#refreshButton"),
};

let nearestStationName = localStorage.getItem("weatherStation") || "香港天文台";
let isRefreshing = false;

function updateClock() {
  const now = new Date();
  elements.clock.textContent = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(now);
  elements.dateLabel.textContent = new Intl.DateTimeFormat("zh-HK", {
    month: "long",
    day: "numeric",
  }).format(now) + ` ${new Intl.DateTimeFormat("zh-HK", { weekday: "long" }).format(now)}`;
}

function distanceSquared(lat1, lon1, lat2, lon2) {
  const adjustedLon = (lon1 - lon2) * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return (lat1 - lat2) ** 2 + adjustedLon ** 2;
}

function chooseNearestStation(latitude, longitude) {
  const nearest = stations.reduce((best, station) => {
    const distance = distanceSquared(latitude, longitude, station.lat, station.lon);
    return distance < best.distance ? { station, distance } : best;
  }, { station: stations[0], distance: Infinity }).station;

  nearestStationName = nearest.name;
  localStorage.setItem("weatherStation", nearestStationName);
}

function locateUser() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      chooseNearestStation(coords.latitude, coords.longitude);
      refreshWeather();
    },
    () => {
      elements.stationName.textContent = `${nearestStationName} · 定位未允許`;
    },
    { enableHighAccuracy: false, timeout: 10_000, maximumAge: 3_600_000 },
  );
}

async function getJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`資料服務回應 ${response.status}`);
  return response.json();
}

function classifyWeather(iconCode, forecastText = "", alerts = []) {
  const text = `${forecastText} ${alerts.join(" ")}`;

  if (iconCode === 65 || /雷暴|雷雨|閃電/.test(text)) return "thunderstorm";
  if (iconCode === 80 || /強風|大風|烈風|暴風|季候風/.test(text)) return "windy";
  if ([83, 84].includes(iconCode) || /有霧|薄霧|能見度低/.test(text)) return "foggy";
  if ([62, 63, 64, 77].includes(iconCode) || /雨|驟雨|水浸/.test(text)) return "rain";
  if (iconCode === 61 || /天陰|密雲/.test(text)) return "overcast";
  if ([54, 60, 76, 82].includes(iconCode) || /多雲/.test(text)) return "cloudy";
  if ([51, 52, 53].includes(iconCode) || /部分時間有陽光|短暫陽光|間有陽光/.test(text)) {
    return "partly-sunny";
  }
  return "sunny";
}

function getWarningBadges(alerts) {
  const warningTypes = [
    { pattern: /雷暴|閃電/, image: "thunderstorm", label: "雷暴警告" },
    { pattern: /強烈季候風/, image: "monsoon", label: "強烈季候風信號" },
    { pattern: /黑色暴雨/, image: "rain-black", label: "黑色暴雨警告" },
    { pattern: /紅色暴雨/, image: "rain-red", label: "紅色暴雨警告" },
    { pattern: /黃色暴雨|暴雨警告/, image: "rain-amber", label: "黃色暴雨警告" },
    { pattern: /十號/, image: "tc10", label: "十號颶風信號" },
    { pattern: /九號/, image: "tc9", label: "九號烈風或暴風風力增強信號" },
    { pattern: /八號東北/, image: "tc8ne", label: "八號東北烈風或暴風信號" },
    { pattern: /八號西北/, image: "tc8nw", label: "八號西北烈風或暴風信號" },
    { pattern: /八號東南/, image: "tc8se", label: "八號東南烈風或暴風信號" },
    { pattern: /八號西南|八號/, image: "tc8sw", label: "八號西南烈風或暴風信號" },
    { pattern: /三號/, image: "tc3", label: "三號強風信號" },
    { pattern: /一號|熱帶氣旋/, image: "tc1", label: "一號戒備信號" },
    { pattern: /酷熱|高溫/, image: "hot", label: "酷熱天氣警告" },
    { pattern: /寒冷|低溫/, image: "cold", label: "寒冷天氣警告" },
    { pattern: /霜凍/, image: "frost", label: "霜凍警告" },
    { pattern: /水浸/, image: "flood", label: "新界北部水浸特別報告" },
    { pattern: /山泥傾瀉/, image: "landslip", label: "山泥傾瀉警告" },
  ];
  const text = alerts.join(" ");
  const badges = warningTypes.filter(({ pattern }) => pattern.test(text));

  return badges
    .map(
      ({ image, label }) => `
        <img
          class="warning-badge"
          src="assets/hko-warnings/${image}.gif"
          alt="${label}"
          title="${label}"
        />
      `,
    )
    .join("");
}

function applyWeatherCategory(category) {
  document.body.dataset.weatherTheme = category;
  elements.peppaCharacter.src = `assets/weather-8/peppa/${category}.png`;
}

async function refreshWeather() {
  const currentUrl = `${HKO_BASE}?dataType=rhrread&lang=tc`;
  const forecastUrl = `${HKO_BASE}?dataType=flw&lang=tc`;
  const [current, forecast] = await Promise.all([
    getJson(currentUrl),
    getJson(forecastUrl),
  ]);

  const temperatures = current.temperature?.data || [];
  const selected =
    temperatures.find((item) => item.place === nearestStationName) ||
    temperatures.find((item) => item.place === "香港天文台") ||
    temperatures[0];

  if (selected) {
    elements.temperature.textContent = Math.round(selected.value);
    elements.stationName.textContent = `${selected.place} · 最近觀測`;
  }

  const alerts = [
    ...(current.warningMessage || []),
    ...(current.specialWxTips || []),
  ].filter(Boolean);
  const iconCode = current.icon?.[0];
  const category = classifyWeather(iconCode, forecast.forecastDesc, alerts);
  const categoryInfo = weatherCategories[category];
  elements.weatherSummary.textContent = categoryInfo.label;
  elements.forecast.textContent =
    forecast.forecastDesc || "暫時未能取得今日天氣預報。";
  applyWeatherCategory(category);
  const warningBadges = getWarningBadges(alerts);
  elements.warningBox.classList.toggle("hidden", !warningBadges);
  elements.warningBadges.innerHTML = warningBadges;
  elements.warningBox.setAttribute("aria-label", alerts.join(" "));
}

function formatEta(etaText) {
  const eta = new Date(etaText);
  const minutes = Math.max(0, Math.ceil((eta.getTime() - Date.now()) / 60_000));
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(eta);
  return { time, minutes };
}

async function refreshBus() {
  const response = await getJson(BUS_ETA_URL);
  const arrivals = (response.data || [])
    .filter((item) => item.dir === "I" && item.eta)
    .sort((a, b) => new Date(a.eta) - new Date(b.eta))
    .slice(0, 3);

  if (!arrivals.length) {
    elements.etaList.innerHTML =
      '<li class="eta-row empty-row">暫時沒有即時到站資料</li>';
    return;
  }

  elements.etaList.innerHTML = arrivals
    .map((arrival, index) => {
      const { time, minutes } = formatEta(arrival.eta);
      const remark = arrival.rmk_tc?.trim();
      return `
        <li class="eta-row">
          <span class="eta-order">${index + 1}</span>
          <span class="eta-time">${time}</span>
          ${
            remark
              ? `<span class="eta-remark">${remark}</span>`
              : `<span class="eta-minutes">${minutes <= 1 ? "即將到站" : `${minutes} 分鐘`}</span>`
          }
        </li>
      `;
    })
    .join("");
}

async function refreshAll() {
  if (isRefreshing) return;
  isRefreshing = true;
  elements.lastUpdated.textContent = "正在更新";

  const results = await Promise.allSettled([refreshWeather(), refreshBus()]);
  const rejected = results.find((result) => result.status === "rejected");
  if (rejected) console.error(rejected.reason);

  const now = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date());
  elements.lastUpdated.textContent = `${now} 更新 · 每分鐘自動更新`;
  isRefreshing = false;
}

elements.refreshButton.addEventListener("click", refreshAll);
updateClock();
locateUser();
refreshAll();
setInterval(updateClock, 1_000);
setInterval(refreshAll, REFRESH_INTERVAL_MS);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./service-worker.js").catch(console.error);
}
