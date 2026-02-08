
        /* --- 1. QUOTE LOGICA (Gefixt met DummyJSON) --- */
        async function fetchNewQuote() {
            const textEl = document.getElementById('quote-text');
            const authorEl = document.getElementById('quote-author');
            
            textEl.style.opacity = 0.5;

            try {
                // Nieuwe, stabiele API
                const response = await fetch('https://dummyjson.com/quotes/random');
                const data = await response.json();
                
                textEl.innerText = `"${data.quote}"`;
                authorEl.innerText = `- ${data.author}`;
            } catch (error) {
                console.error(error);
                textEl.innerText = "\"Code is like humor. When you have to explain it, it’s bad.\"";
                authorEl.innerText = "- Cory House";
            } finally {
                textEl.style.opacity = 1;
            }
        }

        /* --- 2. WEER LOGICA --- */
        async function getWeather() {
            let lat = 52.3676; let lon = 4.9041; let city = "AMSTERDAM";
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(position => {
                    fetchWeatherData(position.coords.latitude, position.coords.longitude, "LOKALE LOCATIE");
                }, () => { fetchWeatherData(lat, lon, city); });
            } else { fetchWeatherData(lat, lon, city); }
        }

        async function fetchWeatherData(lat, lon, name) {
            try {
                const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
                const data = await res.json();
                const code = data.current_weather.weathercode;
                
                document.getElementById('location').innerText = name;
                document.getElementById('temp').innerText = `${Math.round(data.current_weather.temperature)}°C`;
                
                let icon = "☁️"; let desc = "Bewolkt";
                if (code <= 1) { icon = "☀️"; desc = "Zonnig"; }
                else if (code <= 3) { icon = "⛅"; desc = "Half bewolkt"; }
                else if (code <= 60) { icon = "🌧️"; desc = "Regen"; }
                else if (code <= 80) { icon = "⛈️"; desc = "Storm"; }
                
                document.getElementById('weather-icon').innerText = icon;
                document.getElementById('weather-desc').innerText = desc;
            } catch (e) { console.log(e); }
        }

        /* --- 3. BTC TRACKER LOGICA (Jouw code) --- */
        const alertThreshold = 50000;
        let btcChart;
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

        function playAlertSound() {
            if (audioCtx.state === 'suspended') return;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain); gain.connect(audioCtx.destination);
            osc.type = 'sine'; osc.frequency.setValueAtTime(880, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.5);
            osc.start(); osc.stop(audioCtx.currentTime + 0.5);
        }

        async function updateData(period, buttonElement) {
            document.querySelectorAll('.btc-btn').forEach(b => b.classList.remove('active'));
            if(buttonElement) buttonElement.classList.add('active');

            let binanceInterval = '1m'; 
            let limit = 60;

            switch(period) {
                case '1d': binanceInterval = '15m'; limit = 96; break;
                case '1w': binanceInterval = '1h'; limit = 168; break;
                case '1M': binanceInterval = '4h'; limit = 180; break;
                case 'all': binanceInterval = '1M'; limit = 1000; break; 
                default: binanceInterval = '1m'; limit = 60;
            }

            try {
                const response = await fetch(`https://api.binance.com/api/v3/klines?symbol=BTCEUR&interval=${binanceInterval}&limit=${limit}`);
                const data = await response.json();
                
                const prices = data.map(d => parseFloat(d[4]));
                const latestPrice = prices[prices.length - 1];
                
                const labels = data.map(d => {
                    const date = new Date(d[0]);
                    if(period === 'all') return date.getFullYear();
                    if(period === '1M' || period === '1w') return date.toLocaleDateString([], {day:'2-digit', month:'2-digit'});
                    return date.getHours() + ":" + String(date.getMinutes()).padStart(2, '0');
                });

                document.getElementById('btc-price').innerText = latestPrice.toLocaleString('nl-NL', { minimumFractionDigits: 2 });
                
                const statusMsg = document.getElementById('status-message');
                if (latestPrice < alertThreshold) {
                    statusMsg.style.display = 'block';
                    playAlertSound();
                } else {
                    statusMsg.style.display = 'none';
                }

                if (btcChart) btcChart.destroy();
                const ctx = document.getElementById('btcChart').getContext('2d');
                
                btcChart = new Chart(ctx, {
                    type: 'line',
                    data: {
                        labels: labels,
                        datasets: [{
                            label: 'BTC/EUR',
                            data: prices,
                            borderColor: latestPrice < prices[0] ? '#ff4d4d' : '#2ecc71',
                            backgroundColor: 'rgba(255, 255, 255, 0.05)',
                            pointRadius: period === 'all' ? 2 : 0,
                            borderWidth: 2,
                            fill: true,
                            tension: 0.1
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { 
                            legend: { display: false },
                            annotation: {
                                annotations: {
                                    line1: {
                                        type: 'line',
                                        yMin: alertThreshold,
                                        yMax: alertThreshold,
                                        borderColor: 'rgba(255, 255, 255, 0.3)',
                                        borderWidth: 1,
                                        borderDash: [5, 5],
                                        label: { display: false }
                                    }
                                }
                            }
                        },
                        scales: {
                            x: { grid: { display: false }, ticks: { color: '#666', maxTicksLimit: 6 } },
                            y: { grid: { color: '#333' }, ticks: { color: '#666' } }
                        }
                    }
                });
            } catch (e) {
                console.error("Fout:", e);
                document.getElementById('btc-price').innerText = "Fout";
            }
        }

        // --- STARTUP ---
        window.addEventListener('click', () => { if (audioCtx.state === 'suspended') audioCtx.resume(); });
        
        window.onload = () => {
            fetchNewQuote();
            getWeather();
            // Start BTC op 'Altijd' (all)
            updateData('all', document.getElementById('btn-all'));
        };

        // Ververs BTC data elke 30 sec
        setInterval(() => {
            const activeBtn = document.querySelector('.btc-btn.active');
            if(activeBtn) {
                const periodText = activeBtn.innerText;
                let period = '1h';
                if(periodText === '1 Dag') period = '1d';
                if(periodText === '1 Week') period = '1w';
                if(periodText === '1 Maand') period = '1M';
                if(periodText === 'Altijd') period = 'all';
                updateData(period, activeBtn);
            }
        }, 30000);
