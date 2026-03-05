document.addEventListener('DOMContentLoaded', () => {

    const form = document.getElementById('simForm');
    const resultsSection = document.getElementById('resultsSection');
    const initialState = document.getElementById('initialState');
    const summaryCards = document.getElementById('summaryCards');
    const customScrollbar = document.getElementById('activeSequence');
    const activeSeek = document.getElementById('activeSeek');
    const activeAlgoTitle = document.getElementById('activeAlgoTitle');
    const activeAlgoInfoBtn = document.getElementById('activeAlgoInfoBtn');

    let currentResults = null;
    let currentAlgo = 'FCFS';

    // Chart.js global defaults for retro tech aesthetic
    Chart.defaults.font.family = "'Space Mono', monospace";
    Chart.defaults.color = "#8b949e";
    Chart.defaults.scale.grid.color = "#30363d";

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            requests: document.getElementById('requests').value,
            head: document.getElementById('head').value,
            size: document.getElementById('size').value,
            direction: document.querySelector('input[name="direction"]:checked').value
        };

        const btn = form.querySelector('button');
        const originalHTML = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-gear fa-spin"></i><span> COMPILING...</span>';
        btn.disabled = true;

        try {
            const res = await fetch('/api/simulate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (data.status === 'success') {
                currentResults = data.results;

                initialState.style.display = 'none';
                resultsSection.style.display = 'flex';
                renderResults();
            } else {
                alert('FATAL ERROR: ' + data.message);
            }
        } catch (err) {
            alert('SYSTEM FAILURE: Cannot reach host server.');
        } finally {
            btn.innerHTML = originalHTML;
            btn.disabled = false;
        }
    });

    function renderResults() {
        let bestSeek = Infinity;
        let bestAlgo = '';
        Object.entries(currentResults).forEach(([algo, info]) => {
            if (info.total_seek < bestSeek) {
                bestSeek = info.total_seek;
                bestAlgo = algo;
            }
        });

        summaryCards.innerHTML = '';
        const order = ["FCFS", "SSTF", "SCAN", "C-SCAN", "LOOK", "C-LOOK"];

        order.forEach(algo => {
            const info = currentResults[algo];
            const isBest = algo === bestAlgo;
            const isActive = algo === currentAlgo;

            const card = document.createElement('div');
            card.className = `pixel-card p-4 ${isActive ? 'active' : ''} group relative`;
            card.innerHTML = `
                <div class="flex justify-between items-start mb-2 relative z-10 w-full">
                    <span class="font-pixel text-xl tracking-widest uppercase card-title ${isActive ? 'text-[var(--accent-amber)]' : 'text-white'}">${algo}</span>
                    <button type="button" class="info-btn" data-info="algo_${algo}">?</button>
                </div>
                ${isBest ? '<div class="absolute bottom-2 right-2 text-[var(--accent-cyan)] font-mono text-[9px] uppercase tracking-widest [text-shadow:0_0_5px_rgba(15,255,243,0.8)]">> OPTIMAL</div>' : ''}
                <div class="text-3xl font-pixel text-center text-[var(--text-main)] mt-4">${info.total_seek}</div>
            `;

            card.onclick = (e) => {
                if (e.target.closest('.info-btn')) return;
                selectAlgo(algo);
            };

            summaryCards.appendChild(card);
        });

        if (!currentAlgo || !order.includes(currentAlgo)) {
            currentAlgo = order[1]; // default SSTF
        }
        selectAlgo(currentAlgo);
    }

    function selectAlgo(algo) {
        currentAlgo = algo;
        const info = currentResults[algo];

        // Update cards visually
        const cards = summaryCards.children;
        const order = ["FCFS", "SSTF", "SCAN", "C-SCAN", "LOOK", "C-LOOK"];
        Array.from(cards).forEach((card, index) => {
            if (order[index] === currentAlgo) {
                card.classList.add('active');
                card.querySelector('.card-title').classList.replace('text-white', 'text-[var(--accent-amber)]');
            } else {
                card.classList.remove('active');
                card.querySelector('.card-title').classList.replace('text-[var(--accent-amber)]', 'text-white');
            }
        });

        activeAlgoTitle.innerText = `${algo} PROFILE`;
        activeAlgoInfoBtn.setAttribute('data-info', `algo_${algo}`);
        activeSeek.innerText = info.total_seek;

        customScrollbar.innerHTML = info.sequence.map((r, i) => {
            const diff = i > 0 ? Math.abs(info.sequence[i] - info.sequence[i - 1]) : 0;
            return `
            <div class="flex items-center justify-between py-1 border-b-[2px] border-dashed border-[#1f2937] hover:bg-[#1f2937] px-2 transition-none cursor-crosshair">
                <span class="text-xs text-[var(--text-muted)]">> ${String(i).padStart(2, '0')}</span>
                <span class="font-bold text-[var(--accent-cyan)]">T_${r}</span>
                <span class="text-xs ${diff > 0 ? 'text-[var(--accent-amber)]' : 'text-gray-600'}">${diff > 0 ? `+${diff}` : '-'}</span>
            </div>
            `;
        }).join('');

        renderChart(algo, info.sequence);
        attachInfoListeners();
    }

    function renderChart(algo, sequence) {
        const ctx = document.getElementById('diskChart').getContext('2d');
        const size = parseInt(document.getElementById('size').value, 10);

        if (window.myChart) {
            window.myChart.destroy();
        }

        const dataPoints = sequence.map((val, idx) => ({ x: val, y: idx }));

        window.myChart = new Chart(ctx, {
            type: 'line',
            data: {
                datasets: [{
                    label: algo + ' TRAJECTORY',
                    data: dataPoints,
                    borderColor: '#ff7b00', // Amber neon line
                    borderWidth: 3,
                    pointBackgroundColor: '#0ffff3', // Cyan dots
                    pointBorderColor: '#010409',
                    pointBorderWidth: 2,
                    pointRadius: 6,
                    pointHoverRadius: 10,
                    pointHoverBackgroundColor: '#fff',
                    fill: false,
                    tension: 0,
                    stepped: false // we keep angular straight lines for tech vibe
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: 15 },
                scales: {
                    x: {
                        type: 'linear',
                        position: 'top',
                        min: 0,
                        max: size - 1,
                        grid: {
                            color: '#30363d',
                            lineWidth: 2,
                            drawBorder: true
                        },
                        title: { display: false },
                        ticks: { color: '#0ffff3', font: { family: "'VT323', monospace", size: 16 } }
                    },
                    y: {
                        type: 'linear',
                        reverse: true,
                        grid: {
                            color: '#30363d',
                            lineWidth: 2,
                            drawBorder: true
                        },
                        title: { display: false },
                        ticks: {
                            stepSize: 1,
                            precision: 0,
                            color: '#8b949e',
                            font: { family: "'Space Mono', monospace", size: 11 },
                            callback: function (val) { return 'OP_' + String(val).padStart(2, '0'); }
                        }
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#010409',
                        titleFont: { family: "'VT323', monospace", size: 18 },
                        bodyFont: { family: "'Space Mono', monospace", size: 12 },
                        padding: 10,
                        borderColor: '#ff7b00',
                        borderWidth: 2,
                        callbacks: {
                            title: function () { return null; },
                            label: function (context) {
                                return `> HEAD POSITION = ${context.parsed.x}`;
                            }
                        }
                    }
                }
            }
        });
    }

    // Modal Dictionary
    const educationalContent = {
        "request_sequence": {
            title: "Request [Sequence] Array",
            body: `<p>A comma-separated string mapping logical block addresses (LBAs) mapping to physical cylinder tracks requesting read/write interrupts.</p>
                   <div class="mt-4 p-3 border-l-4 border-[var(--accent-cyan)] bg-[rgba(15,255,243,0.05)] text-[var(--accent-cyan)] uppercase">> ANALOGY: Like an autonomous elevator queuing requested floors.</div>`
        },
        "initial_head": {
            title: "Initial Actuator_Head",
            body: `<p>The resting physical position [Track Index] of the disk's Read/Write spindle arm immediately prior to the execution cycle.</p>`
        },
        "disk_size": {
            title: "Platter Limit [Total_Size]",
            body: `<p>The absolute maximum addressable physical bounds of the magnetic disk.</p>
                   <p class="mt-4 p-2 bg-[#1f2937] text-white">System Indexing Range: [0] to [SIZE - 1]</p>`
        },
        "direction": {
            title: "Actuator Initial_Vector",
            body: `<p>The deterministic physical velocity direction initialized by the OS scheduler.</p>
                   <ul class="list-none mt-4 space-y-2 border-2 border-[#1f2937] p-4 text-[var(--accent-amber)] uppercase">
                     <li><strong><Left> :</strong> Head accelerates towards central hub (Track 0).</li>
                     <li><strong><Right>:</strong> Head accelerates towards outer rim (Max Size).</li>
                   </ul>`
        },
        "disk_scheduling": {
            title: "Disk_Sched_Optimizer.exe",
            body: `<p>Because physical platters possess extreme mechanical latency (Seek + Rotation), processing logical queue calls blindly leads to catastrophic IO bottlenecks.</p>
                   <p class="mt-4"><strong>Algorithms sort trajectories to mathematically guarantee the lowest actuator traversal delta, saving critical milliseconds.</strong></p>`
        },
        "total_seek_time": {
            title: "Metric: Total_Seek_Delta",
            body: `<p>The sum absolute integer distance the physical hardware head traversed to resolve the queue.</p>
                   <div class="mt-4 border-2 border-red-500 bg-red-900/30 font-mono p-4 text-red-400">
                     FORMULA: ∑ | T(N) - T(N-1) |
                   </div>
                   <p class="mt-4 text-[var(--accent-cyan)] uppercase">> Minimized integer = Superior Algorithm.</p>`
        },
        "seek_sequence": {
            title: "Trajectory Path",
            body: `<p>The calculated array of track nodes generated by the active algorithm heuristic.</p>`
        },
        "algo_FCFS": {
            title: "ALGO :: FCFS [First-Come First-Served]",
            body: `<p>Null optimization. Processes the interrupt queue strictly linearly based on arrival timestamp.</p>
                   <div class="mt-4 border-2 border-[var(--border-main)] py-2 px-4">
                     <p class="text-green-500 uppercase font-bold">> STATUS: POSITIVE</p> Absolute fairness. Zero processing overhead. No deadlock risk.
                   </div>
                   <div class="border-[var(--border-main)] border-2 border-t-0 p-4">
                     <p class="text-red-500 uppercase font-bold">> WARNING: CRITICAL NEGATIVE</p> Random erratic arm swings destroy mechanical lifespan and bottleneck performance.
                   </div>`
        },
        "algo_SSTF": {
            title: "ALGO :: SSTF [Shortest Seek Time First]",
            body: `<p>Greedy logic loop. The actuator locks onto the nearest geographic sector relative to its current XY, regardless of queue priority.</p>
                   <div class="mt-4 border-2 border-[var(--border-main)] py-2 px-4">
                     <p class="text-green-500 uppercase font-bold">> STATUS: POSITIVE</p> Instant, massive reduction in traversal delta compared to FCFS.
                   </div>
                   <div class="border-[var(--border-main)] border-2 border-t-0 p-4">
                     <p class="text-red-500 uppercase font-bold">> WARNING: STARVATION CASCADE</p> Distant requested tracks will time out indefinitely if a localized burst cluster keeps the arm trapped in one radial zone.
                   </div>`
        },
        "algo_SCAN": {
            title: "ALGO :: SCAN [Elevator Logic]",
            body: `<p>The actuator accelerates linearly until it strikes the absolute physical rim of the platter chassis [0 or Max], bypassing unrequested tracks purely out of momentum, then rebounds.</p>
                   <div class="mt-4 border-2 border-[var(--border-main)] py-2 px-4">
                     <p class="text-green-500 uppercase font-bold">> STATUS: POSITIVE</p> Mathematically prevents starvation. Predictable throughput bounding.
                   </div>
                   <div class="border-[var(--border-main)] border-2 border-t-0 p-4">
                     <p class="text-red-500 uppercase font-bold">> WARNING: INEFFICIENCY</p> Bashing into the chassis wall when the final request was 40% closer is a massive waste of IO bandwidth.
                   </div>`
        },
        "algo_C-SCAN": {
            title: "ALGO :: Circular SCAN",
            body: `<p>Treats the physical platter as an endless software loop. Sweeps towards one rim, then forces an instant silent-recoil to the polar opposite rim without acknowledging any requests on the return flight.</p>
                   <p class="mt-4 p-4 border border-[var(--accent-cyan)] text-[var(--accent-cyan)]">> RESULT: Guarantees 100% uniform expected wait latency for all data sectors, correcting SCAN's bias for center tracks.</p>`
        },
        "algo_LOOK": {
            title: "ALGO :: LOOK [Smart SCAN]",
            body: `<p>A patched iteration of SCAN. Memory look-ahead arrays track the lowest/highest integer in the active queue.</p>
                   <p class="mt-4">> The actuator reverses polarity precisely at the furthest request node, completely circumventing SCAN's physical-boundary bottleneck.</p>`
        },
        "algo_C-LOOK": {
            title: "ALGO :: Circular LOOK",
            body: `<p>The ultimate fusion model. Integrates the uniform latency buffering of C-SCAN with the aggressive dynamic bounding matrices of LOOK.</p>
                   <p class="mt-4 p-4 border-l-4 border-amber-500 text-amber-500 uppercase font-bold">
                     > Execution: Sweep to last node -> Silent recoil to furthest opposite node -> Loop.
                   </p>`
        }
    };

    const infoModal = document.getElementById('infoModal');
    const modalBackdrop = document.getElementById('modalBackdrop');
    const modalContentWrapper = document.getElementById('modalContentWrapper');
    const closeModalBtn = document.getElementById('closeModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');

    function openModal(infoKey) {
        const content = educationalContent[infoKey];
        if (!content) return;

        modalTitle.innerText = content.title;
        modalBody.innerHTML = content.body;

        infoModal.classList.remove('hidden');
        infoModal.classList.add('flex');

        void infoModal.offsetWidth;

        infoModal.classList.remove('opacity-0');
        infoModal.classList.add('opacity-100');

        modalContentWrapper.classList.remove('hidden');
        modalContentWrapper.classList.add('modal-enter');
        modalContentWrapper.classList.remove('modal-exit');
    }

    function closeInfoModal() {
        infoModal.classList.remove('opacity-100');
        infoModal.classList.add('opacity-0');

        modalContentWrapper.classList.remove('modal-enter');
        modalContentWrapper.classList.add('modal-exit');

        setTimeout(() => {
            infoModal.classList.add('hidden');
            infoModal.classList.remove('flex');
            modalContentWrapper.classList.add('hidden');
        }, 200);
    }

    closeModalBtn.addEventListener('click', closeInfoModal);
    modalBackdrop.addEventListener('click', closeInfoModal);

    function attachInfoListeners() {
        const oldBtns = document.querySelectorAll('.info-btn');
        oldBtns.forEach(btn => {
            const clone = btn.cloneNode(true);
            btn.parentNode.replaceChild(clone, btn);
        });

        document.querySelectorAll('.info-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                openModal(btn.getAttribute('data-info'));
            });
        });
    }

    attachInfoListeners();

    // ============================
    // COMPARE ALL ALGORITHMS
    // ============================
    const compareAllBtn = document.getElementById('compareAllBtn');
    const comparisonDashboard = document.getElementById('comparisonDashboard');
    const closeBenchmarkBtn = document.getElementById('closeBenchmark');
    let compareBarChartInstance = null;
    let compareTrajectoryChartInstance = null;

    const algoColors = {
        'FCFS':   { border: '#ff7b00', bg: 'rgba(255,123,0,0.2)' },
        'SSTF':   { border: '#0ffff3', bg: 'rgba(15,255,243,0.2)' },
        'SCAN':   { border: '#58a6ff', bg: 'rgba(88,166,255,0.2)' },
        'C-SCAN': { border: '#f778ba', bg: 'rgba(247,120,186,0.2)' },
        'LOOK':   { border: '#7ee787', bg: 'rgba(126,231,135,0.2)' },
        'C-LOOK': { border: '#d2a8ff', bg: 'rgba(210,168,255,0.2)' }
    };

    compareAllBtn.addEventListener('click', async () => {
        const payload = {
            requests: document.getElementById('requests').value,
            head: document.getElementById('head').value,
            size: document.getElementById('size').value,
            direction: document.querySelector('input[name="direction"]:checked').value
        };

        const originalHTML = compareAllBtn.innerHTML;
        compareAllBtn.innerHTML = '<i class="fa-solid fa-gear fa-spin"></i><span> BENCHMARKING...</span>';
        compareAllBtn.disabled = true;

        try {
            const res = await fetch('/api/simulate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (data.status === 'success') {
                renderComparison(data.results, parseInt(payload.size, 10));
                comparisonDashboard.style.display = 'block';
                comparisonDashboard.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
                alert('FATAL ERROR: ' + data.message);
            }
        } catch (err) {
            alert('SYSTEM FAILURE: Cannot reach host server.');
        } finally {
            compareAllBtn.innerHTML = originalHTML;
            compareAllBtn.disabled = false;
        }
    });

    closeBenchmarkBtn.addEventListener('click', () => {
        comparisonDashboard.style.display = 'none';
    });

    function renderComparison(results, diskSize) {
        const order = ['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'];
        const seeks = order.map(a => results[a].total_seek);
        const minSeek = Math.min(...seeks);

        // ---- BAR CHART ----
        if (compareBarChartInstance) compareBarChartInstance.destroy();

        const barCtx = document.getElementById('compareBarChart').getContext('2d');
        compareBarChartInstance = new Chart(barCtx, {
            type: 'bar',
            data: {
                labels: order,
                datasets: [{
                    label: 'Total Seek',
                    data: seeks,
                    backgroundColor: order.map((a, i) => {
                        return seeks[i] === minSeek ? 'rgba(15,255,243,0.6)' : algoColors[a].bg;
                    }),
                    borderColor: order.map((a, i) => {
                        return seeks[i] === minSeek ? '#0ffff3' : algoColors[a].border;
                    }),
                    borderWidth: 2,
                    borderSkipped: false,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: 10 },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#010409',
                        titleFont: { family: "'VT323', monospace", size: 18 },
                        bodyFont: { family: "'Space Mono', monospace", size: 12 },
                        padding: 10,
                        borderColor: '#ff7b00',
                        borderWidth: 2,
                        callbacks: {
                            label: function(ctx) {
                                const isBest = ctx.parsed.y === minSeek;
                                return `> SEEK = ${ctx.parsed.y}${isBest ? '  ★ OPTIMAL' : ''}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: '#30363d', lineWidth: 1 },
                        ticks: { color: '#0ffff3', font: { family: "'VT323', monospace", size: 18 } }
                    },
                    y: {
                        grid: { color: '#30363d', lineWidth: 1 },
                        ticks: { color: '#8b949e', font: { family: "'Space Mono', monospace", size: 11 } },
                        title: {
                            display: true,
                            text: 'TOTAL SEEK DISTANCE',
                            color: '#8b949e',
                            font: { family: "'VT323', monospace", size: 16 }
                        }
                    }
                }
            }
        });

        // ---- TRAJECTORY OVERLAY CHART ----
        if (compareTrajectoryChartInstance) compareTrajectoryChartInstance.destroy();

        const trajCtx = document.getElementById('compareTrajectoryChart').getContext('2d');
        const maxLen = Math.max(...order.map(a => results[a].sequence.length));

        const datasets = order.map(algo => {
            const seq = results[algo].sequence;
            const dataPoints = seq.map((val, idx) => ({ x: val, y: idx }));
            return {
                label: algo,
                data: dataPoints,
                borderColor: algoColors[algo].border,
                borderWidth: 2,
                pointBackgroundColor: algoColors[algo].border,
                pointBorderColor: '#010409',
                pointBorderWidth: 1,
                pointRadius: 4,
                pointHoverRadius: 7,
                fill: false,
                tension: 0,
            };
        });

        compareTrajectoryChartInstance = new Chart(trajCtx, {
            type: 'line',
            data: { datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: 10 },
                scales: {
                    x: {
                        type: 'linear',
                        position: 'top',
                        min: 0,
                        max: diskSize - 1,
                        grid: { color: '#30363d', lineWidth: 1 },
                        ticks: { color: '#0ffff3', font: { family: "'VT323', monospace", size: 14 } }
                    },
                    y: {
                        type: 'linear',
                        reverse: true,
                        grid: { color: '#30363d', lineWidth: 1 },
                        ticks: {
                            stepSize: 1,
                            precision: 0,
                            color: '#8b949e',
                            font: { family: "'Space Mono', monospace", size: 10 },
                            callback: function(val) { return 'OP_' + String(val).padStart(2, '0'); }
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: true,
                        position: 'bottom',
                        labels: {
                            color: '#c9d1d9',
                            font: { family: "'VT323', monospace", size: 16 },
                            padding: 15,
                            usePointStyle: true,
                            pointStyle: 'rect',
                        }
                    },
                    tooltip: {
                        backgroundColor: '#010409',
                        titleFont: { family: "'VT323', monospace", size: 16 },
                        bodyFont: { family: "'Space Mono', monospace", size: 11 },
                        padding: 8,
                        borderColor: '#30363d',
                        borderWidth: 1,
                        callbacks: {
                            title: function() { return null; },
                            label: function(ctx) {
                                return `${ctx.dataset.label}: HEAD = ${ctx.parsed.x}`;
                            }
                        }
                    }
                }
            }
        });

        // ---- STATS TABLE ----
        const tbody = document.getElementById('compareStatsBody');
        tbody.innerHTML = '';

        order.forEach(algo => {
            const info = results[algo];
            const seq = info.sequence;
            const moves = seq.length - 1;
            const seekDeltas = [];
            for (let i = 1; i < seq.length; i++) {
                seekDeltas.push(Math.abs(seq[i] - seq[i - 1]));
            }
            const avgSeek = moves > 0 ? (info.total_seek / moves).toFixed(1) : '0';
            const maxSingleSeek = seekDeltas.length > 0 ? Math.max(...seekDeltas) : 0;
            const minSingleSeek = seekDeltas.length > 0 ? Math.min(...seekDeltas) : 0;
            const isBest = info.total_seek === minSeek;

            // Star rating: best gets 5 stars, worst gets 1, others proportional
            const maxSeekValue = Math.max(...seeks);
            const range = maxSeekValue - minSeek;
            let stars = 5;
            if (range > 0) {
                stars = Math.round(5 - ((info.total_seek - minSeek) / range) * 4);
                stars = Math.max(1, Math.min(5, stars));
            }
            const starStr = '★'.repeat(stars) + '☆'.repeat(5 - stars);

            const row = document.createElement('tr');
            row.className = `border-b border-[var(--border-main)] ${isBest ? 'bg-[rgba(15,255,243,0.05)]' : ''} hover:bg-[#1f2937] transition-none`;
            row.innerHTML = `
                <td class="p-3 text-left font-bold" style="color: ${algoColors[algo].border}">
                    ${isBest ? '► ' : '  '}${algo}${isBest ? ' <span class="text-[var(--accent-cyan)] text-[10px] ml-2 uppercase tracking-widest">[OPTIMAL]</span>' : ''}
                </td>
                <td class="p-3 text-center ${isBest ? 'text-[var(--accent-cyan)] font-bold' : 'text-[var(--text-main)]'}">${info.total_seek}</td>
                <td class="p-3 text-center text-[var(--text-muted)]">${avgSeek}</td>
                <td class="p-3 text-center text-[var(--accent-amber)]">${maxSingleSeek}</td>
                <td class="p-3 text-center text-[#7ee787]">${minSingleSeek}</td>
                <td class="p-3 text-center text-[var(--text-muted)]">${moves}</td>
                <td class="p-3 text-center text-[#ffd700] tracking-widest">${starStr}</td>
            `;
            tbody.appendChild(row);
        });
    }

});
