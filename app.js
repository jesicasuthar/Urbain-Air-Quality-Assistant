'use strict';
const $ = id => document.getElementById(id);
const cityLabel = c => [...new Set([c.name,c.admin1,c.country].filter(Boolean))].join(', ');
const levels = [
  [50,'Good','#a9d982','Usual outdoor activities are generally fine.'],
  [100,'Moderate','#e8d686','People unusually sensitive to pollution can consider reducing prolonged, strenuous outdoor activity.'],
  [150,'Unhealthy for sensitive groups','#efb67c','Sensitive groups should reduce prolonged or strenuous outdoor activity.'],
  [200,'Unhealthy','#f08e87','Reduce prolonged or strenuous outdoor activity, especially for sensitive groups.'],
  [300,'Very unhealthy','#e5a1d4','Move strenuous activities indoors to a cleaner space if possible.'],
  [Infinity,'Hazardous','#f4a0ae','Avoid outdoor physical activity and follow official local advisories.']
];
const level = aqi => levels.find(row => aqi <= row[0]);
const initialCity = {name:'Mumbai',country:'India',latitude:19.08,longitude:72.88};
const state = {city:initialCity,current:null,hours:[],cards:[],sequence:0};
const known = [initialCity,{name:'Delhi',country:'India',latitude:28.61,longitude:77.21},{name:'Navi Mumbai',country:'India',latitude:19.03,longitude:73.03},{name:'Pune',country:'India',latitude:18.52,longitude:73.86},{name:'Bengaluru',country:'India',latitude:12.97,longitude:77.59}];
const format = number => Number.isFinite(number) ? Math.round(number) : '—';
async function json(url) {
  const response = await fetch(url,{signal:AbortSignal.timeout(9500)});
  if (!response.ok) throw new Error('Air data request failed');
  return response.json();
}
function renderForecast() {
  const current = state.current;
  const good = current && Number.isFinite(current.us_aqi);
  const [,,color] = good ? level(current.us_aqi) : levels[1];
  $('ring').style.setProperty('--air',color);
  $('ring').style.setProperty('--fill', good ? Math.min(100,current.us_aqi / 5) + '%' : '0%');
  $('status').style.color = color;
  $('aqi').textContent = format(current?.us_aqi);
  $('status').textContent = good ? level(current.us_aqi)[1] : 'AQI unavailable';
  $('summary').textContent = good ? level(current.us_aqi)[3] : 'Check your local monitoring agency before making outdoor plans.';
  for (const [id,key] of [['pm25','pm2_5'],['pm10','pm10']]) {
    $(id).textContent = Number.isFinite(current?.[key]) ? format(current[key]) + ' μg/m³' : '—';
  }
  $('updated').textContent = good ? 'Model estimate · ' + current.time.replace('T',' ') + ' local' : 'Open-Meteo / CAMS model estimate';
  const chart = $('chart');
  chart.replaceChildren();
  const hours = state.hours;
  if (!hours.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Hourly forecast unavailable.';
    chart.append(empty);
    $('trend').textContent = 'Check local official alerts for current guidance.';
    return;
  }
  const max = Math.max(100,...hours.map(hour => hour.aqi));
  for (const {time,aqi} of hours) {
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.setAttribute('aria-label',time.replace('T',' ') + ' local time, US AQI ' + format(aqi));
    bar.style.setProperty('--bar', (aqi / max * 75) + '%');
    bar.style.setProperty('--bar-color',level(aqi)[2]);
    const value = document.createElement('span');
    value.textContent = format(aqi);
    const clock = document.createElement('span');
    clock.textContent = time.slice(11);
    bar.append(value,document.createElement('i'),clock);
    chart.append(bar);
  }
  const lowest = hours.reduce((a,b) => a.aqi <= b.aqi ? a : b);
  $('trend').textContent = 'Lowest forecast: ' + lowest.time.slice(11) + ' local · US AQI ' + format(lowest.aqi) + ' (' + level(lowest.aqi)[1] + ')';
}
async function selectCity(city) {
  const sequence = ++state.sequence;
  state.city = city;
  state.current = null;
  state.hours = [];
  $('city').value = city.name;
  $('locations').replaceChildren();
  $('location').textContent = cityLabel(city);
  renderForecast();
  renderPlan();
  $('status').textContent = 'Loading forecast';
  $('summary').textContent = 'Getting the latest model estimate.';
  try {
    const query = new URLSearchParams({latitude:city.latitude,longitude:city.longitude,current:'us_aqi,pm2_5,pm10',hourly:'us_aqi',forecast_days:'2',timezone:'auto'});
    const data = await json('https://air-quality-api.open-meteo.com/v1/air-quality?' + query);
    if (sequence !== state.sequence) return;
    state.current = data.current ?? null;
    if (data.hourly && state.current?.time) {
      state.hours = data.hourly.time.map((time,index) => ({time,aqi:data.hourly.us_aqi[index]}))
        .filter(row => row.time > state.current.time && Number.isFinite(row.aqi)).slice(0,12);
    }
  } catch {
    // Keep missing values explicit when the provider is unreachable.
  }
  if (sequence === state.sequence) {
    renderForecast();
    renderPlan();
  }
}
$('city-form').addEventListener('submit',async event => {
  event.preventDefault();
  const term = $('city').value.trim();
  if (!term) return;
  $('locations').replaceChildren();
  const match = known.find(city => city.name.toLowerCase() === term.toLowerCase());
  if (match) return selectCity(match);
  const button = event.submitter;
  button.disabled = true;
  $('location').textContent = 'Searching for ' + term + '…';
  try {
    const {results=[]} = await json('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({name:term,count:5,language:'en',format:'json'}));
    if ($('city').value.trim() !== term) {
      $('location').textContent = cityLabel(state.city);
      return;
    }
    $('location').textContent = results.length ? 'Choose a match. Current city: ' + cityLabel(state.city) : 'No match found. Showing ' + cityLabel(state.city) + '.';
    for (const city of results) {
      const option = document.createElement('button');
      option.type = 'button';
      option.textContent = cityLabel(city);
      option.onclick = () => selectCity(city);
      $('locations').append(option);
    }
  } catch {
    $('location').textContent = 'Search unavailable. Try Mumbai, Delhi, Navi Mumbai, Pune or Bengaluru.';
  } finally {
    button.disabled = false;
  }
});
const indoor = ['⌂','Make one room cleaner','Skip candles, incense, and smoky frying on smog days. If you have a portable HEPA purifier, run it in the room you use most. Keep windows closed during outdoor pollution peaks if the room stays comfortable, and ventilate when outdoor conditions improve.','Less smoke generated indoors and fewer airborne particles in the filtered room.'];
const travelCards = {
  car:['◎','Combine trips or share a ride','Group errands into one trip. Try a shared ride, bus, or train when it suits your route, and turn off the engine when parked and safe to do so.','Fewer separate car trips and less idling can cut fuel use and tailpipe emissions.'],
  transit:['◎','Build around the train or bus','Bundle errands on your transit route and wait away from idling vehicles where practical.','Replacing a separate car trip can cut tailpipe emissions. Distance from traffic can reduce immediate exposure.'],
  walk:['◎','Use quieter streets','When local conditions support outdoor activity, take a quieter parallel street. On high-pollution days, consider transit for essential trips or move exercise indoors.','Quieter routes can reduce near-road exposure. Walking and cycling produce zero tailpipe emissions.'],
  home:['◎','Batch deliveries and errands','Consolidate non-urgent orders and group necessary errands. Ask your building or group to avoid idling at pickups.','Combining separate trips can reduce vehicle miles. Switching off parked engines cuts local exhaust.']
};
function renderPlan() {
  const household = $('household').value;
  const aqi = state.current?.us_aqi;
  const sensitive = household === 'family' || household === 'sensitive';
  const high = Number.isFinite(aqi) && aqi > (sensitive ? 100 : 150);
  const activities = {
    family:['Shift playtime','Move strenuous play indoors to a cleaner space when pollution is high. Check school advisories before pickup or sports.'],
    sensitive:['Adjust outdoor activity','Choose a cleaner indoor space for strenuous activity when pollution is elevated. Check local advisories before optional trips.'],
    adult:['Time your exercise','Compare the hourly forecast and official readings. Move strenuous exercise indoors to a cleaner space during pollution peaks.'],
    community:['Set a backup venue','Choose a cleaner indoor backup for group events. Share an official air-quality update and tell participants when the venue changes.']
  };
  const [title,detail] = activities[household];
  state.cards = [
    ['◷',title,(high ? 'Current modeled conditions call for extra care. ' : '') + detail,'Shorter or less strenuous outdoor activity during pollution peaks can reduce the amount of pollution you breathe in.'],
    indoor,travelCards[$('travel').value]
  ];
  $('actions').replaceChildren(...state.cards.map(([icon,heading,body,impact]) => {
    const card = document.createElement('article');
    card.className = 'action';
    card.innerHTML = '<span class="icon" aria-hidden="true"></span><h3></h3><p></p><p class="impact"></p>';
    [icon,heading,body,'Impact · ' + impact].forEach((value,index) => card.children[index].textContent = value);
    return card;
  }));
}
for (const id of ['household','travel']) $(id).addEventListener('change',renderPlan);
const planText = cards => cards.map(([,title,body,impact]) => title + '\n' + body + '\nImpact: ' + impact).join('\n\n');
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(cityLabel(state.city) + ' · Air quality routine\n\n' + planText(state.cards));
    $('copy-status').textContent = 'Routine copied.';
  } catch {
    $('copy-status').textContent = 'Clipboard unavailable. You can select and copy the routine above.';
  }
};
$('legend').replaceChildren(...levels.map(([end,name,color],index) => {
  const label = document.createElement('span');
  label.className = 'level';
  label.style.setProperty('--level',color);
  const start = index ? levels[index - 1][0] + 1 : 0;
  label.textContent = (end === Infinity ? '301+' : start + '–' + end) + ' ' + name;
  return label;
}));
for (const button of document.querySelectorAll('[data-question]')) {
  button.onclick = () => { $('question').value = button.dataset.question; $('question').focus(); };
}
const model = globalThis.LanguageModel;
function mode(message) { $('ai-mode').textContent = message; }
if (model) {
  model.availability().then(status => mode(status === 'unavailable'
    ? 'On-device AI unavailable · guidance mode is active.'
    : 'On-device AI · your first question may trigger a model download.'
  )).catch(() => mode('Guidance mode · on-device AI unavailable.'));
} else {
  mode('Guidance mode · generative replies require a compatible browser with on-device AI.');
}
function guidedAnswer(question,cards,city,aqi) {
  const topics = [[2,/commut|travel|emission|car\b|bus\b|train|cycl|errand/i],[1,/indoor|filter|purifi|cook|window|budget|home/i],[0,/school|pickup|outdoor|exercise|sport|play|group/i]];
  const matched = topics.filter(([,pattern]) => pattern.test(question)).map(([index]) => cards[index]);
  return 'Guidance for ' + city + ' · ' + (Number.isFinite(aqi) ? 'modeled US AQI ' + format(aqi) : 'AQI unavailable') + '\n\n' + planText(matched.length ? matched : cards);
}
$('ask').addEventListener('submit',async event => {
  event.preventDefault();
  const question = $('question').value.trim();
  if (!question) return;
  const answer = $('answer');
  const button = event.submitter;
  const city = cityLabel(state.city);
  const aqi = state.current?.us_aqi;
  const cards = state.cards;
  const household = $('household').selectedOptions[0].textContent;
  const travel = $('travel').selectedOptions[0].textContent;
  const fallback = guidedAnswer(question,cards,city,aqi);
  answer.hidden = false;
  answer.textContent = model ? 'Preparing a response…' : fallback;
  if (!model) return;
  button.disabled = true;
  let session;
  try {
    session = await model.create({
      signal:AbortSignal.timeout(120000),
      initialPrompts:[{role:'system',content:'You help with urban smog and sustainable routines. Use only the provided air readings and actions as factual context. Do not invent readings, health guarantees, savings, or official restrictions. Distinguish personal exposure, indoor particles and emissions. Follow official advisories and never call a forecast hour safe. Stay on topic. Give a concise plain-text reply in English.'}],
      monitor(target) {
        target.addEventListener('downloadprogress',event => {
          mode('Downloading on-device model · ' + Math.round(event.loaded * 100) + '%');
        });
      }
    });
    const result = await session.prompt(JSON.stringify({city,modeledUsAqi:aqi ?? null,household,travel,guidance:planText(cards),question}),{signal:AbortSignal.timeout(45000)});
    answer.textContent = result.trim() || fallback;
    mode(result.trim() ? 'Generated on this device.' : 'Guidance mode · the model returned an empty response.');
  } catch {
    answer.textContent = fallback;
    mode('Guidance mode · on-device AI could not respond.');
  } finally {
    session?.destroy();
    button.disabled = false;
  }
});
selectCity(initialCity);
