# Urban Air Quality Assistant

A web app that helps families and community groups plan around urban smog. It combines city-level air quality forecasts with routines for outdoor activities, cleaner indoor air, and lower-emission travel.

## What it does

- Starts in Mumbai and supports city search. The dashboard shows modeled US AQI, PM₂.₅, PM₁₀, and a 12-hour forecast in local time.
- Adapts the daily routine to the selected household or group and its usual travel mode. Each action explains its effect on personal exposure, indoor particles, or vehicle emissions.
- Answers questions about smog-day routines using Chrome’s on-device Prompt API on compatible devices. The app provides built-in guidance when the model is unavailable.
- Lets users copy the routine to share it with a household or group.

## Architecture

```mermaid
flowchart TD
    UI["Web dashboard"] --> APP["Browser application"]
    APP -->|City search and forecasts| API["Open-Meteo APIs"]
    APP -->|Location, AQI, preferences| RULES["Routine planner"]
    RULES -->|Recommendations and impacts| UI
    RULES -->|Guidance context| ASK["Ask Assistant"]
    APP -->|Question and selected context| ASK
    ASK -->|When available| AI["Chrome on-device Prompt API"]
    AI -->|Generated reply| UI
    ASK -->|Otherwise| FALLBACK["Built-in guidance"]
    FALLBACK -->|Guidance reply| UI
```

1. **Location and forecasts.** Built-in city coordinates cover several Indian cities. Other searches use Open-Meteo geocoding. The app sends the selected coordinates to the Air Quality API and displays the latest modeled conditions and upcoming hourly AQI.
2. **Routine planner.** JavaScript combines the household type, preferred travel mode, and available AQI with predefined recommendations. These explain how each action may affect exposure or emissions.
3. **Ask Assistant.** The browser passes the question, city, modeled AQI, preferences, and routine guidance to Chrome’s `LanguageModel` when supported. If the model is unavailable or a request fails, the assistant selects relevant tips from the current routine.
4. **Hosting.** The repository contains three static files. Forecast requests go directly to Open-Meteo from the browser, and supported generative replies run on the device. The app requires no application server, database, or AI API key.

## Run locally

```bash
git clone https://github.com/jesicasuthar/Urbain-Air-Quality-Assistant.git
cd Urbain-Air-Quality-Assistant
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). Internet access is required for city search and forecasts. Generative replies depend on the browser and device supporting Chrome’s Prompt API. The model may need to download on first use.

| File | Purpose |
| --- | --- |
| `index.html` | Dashboard, planner, assistant, and AQI guide |
| `style.css` | Responsive layout and visual styles |
| `app.js` | City search, forecasts, routine rules, and assistant replies |

## Data and references

The app displays regional model estimates on the **US AQI** scale. Conditions near busy roads and other pollution sources may vary. Follow local official air quality advisories for decisions during severe pollution events.

- [Open-Meteo Air Quality API and CAMS attribution](https://open-meteo.com/en/docs/air-quality-api)
- [AirNow AQI guide](https://www.airnow.gov/aqi/aqi-basics/)
- [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
