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

    // Chart.js global defaults for aesthetic
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.color = "#94a3b8";
    Chart.defaults.scale.grid.color = "rgba(255, 255, 255, 0.05)";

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
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i><span>Processing</span>';
        btn.disabled = true;
        btn.style.opacity = '0.7';

        try {
            const res = await fetch('/api/simulate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (data.status === 'success') {
                currentResults = data.results;

                // Animate transition
                initialState.style.opacity = '0';
                setTimeout(() => {
                    initialState.style.display = 'none';
                    resultsSection.style.display = 'flex';
                    renderResults();
                }, 300);
            } else {
                alert('Anomalous Data Detected: ' + data.message);
            }
        } catch (err) {
            alert('Connection severed. Failed to reach the simulation backend.');
        } finally {
            btn.innerHTML = originalHTML;
            btn.disabled = false;
            btn.style.opacity = '1';
        }
    });

    function renderResults() {
        // Evaluate optimal algorithm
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
            card.className = `algo-card border ${isActive ? 'active' : 'border-[var(--border-subtle)]'} p-5 cursor-pointer relative group`;
            card.innerHTML = `
                <div class="flex justify-between items-start mb-2 relative z-10">
                    <div class="flex items-center gap-2">
                        <span class="text-sm font-bold tracking-widest uppercase ${isActive ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)]'} transition-colors group-hover:text-[var(--accent-primary)]">${algo}</span>
                        <button type="button" class="info-btn w-5 h-5 flex items-center justify-center text-[10px]" data-info="algo_${algo}">
                            <i class="fa-solid fa-expand"></i>
                        </button>
                    </div>
                    ${isBest ? '<div class="px-2 py-0.5 rounded bg-[var(--accent-primary)] text-bg-base text-[10px] font-bold uppercase tracking-wider text-black shadow-[0_0_10px_rgba(129,140,248,0.5)]">Optimal</div>' : ''}
                </div>
                <div class="text-3xl font-mono font-bold ${isActive ? 'text-white' : 'text-[var(--text-main)]'} relative z-10 transition-colors">${info.total_seek}</div>
            `;

            // Handle card click
            card.onclick = (e) => {
                // Prevent interfering with info button
                if (e.target.closest('.info-btn')) return;
                selectAlgo(algo);
            };

            summaryCards.appendChild(card);
        });

        // Initialize display if not already set, or refresh the current one
        if (!currentAlgo || !order.includes(currentAlgo)) {
            currentAlgo = order[1]; // SSTF
        }
        selectAlgo(currentAlgo);
    }

    function selectAlgo(algo) {
        currentAlgo = algo;
        const info = currentResults[algo];

        // Re-render cards to update active state
        renderResultsSidebarOnly();

        // Update specifics
        activeAlgoTitle.innerText = `${algo} Analysis`;
        activeAlgoInfoBtn.setAttribute('data-info', `algo_${algo}`);
        activeSeek.innerText = info.total_seek;

        customScrollbar.innerHTML = info.sequence.map((r, i) => {
            const diff = i > 0 ? Math.abs(info.sequence[i] - info.sequence[i - 1]) : 0;
            return `
            <div class="flex items-center justify-between py-2 border-b border-[var(--border-subtle)] last:border-0 hover:bg-[rgba(255,255,255,0.05)] transition-colors px-3 rounded-lg cursor-default group">
                <span class="text-xs text-[var(--text-muted)] group-hover:text-[var(--text-main)] transition-colors">Op ${String(i).padStart(2, '0')}</span>
                <span class="font-bold text-[var(--accent-primary)] group-hover:text-indigo-300 transition-colors">${r}</span>
                <span class="text-xs font-bold ${diff > 0 ? 'text-rose-400' : 'text-[var(--text-muted)]'}">${diff > 0 ? `+${diff}` : '-'}</span>
            </div>
            `;
        }).join('');

        renderChart(algo, info.sequence);
        attachInfoListeners();
    }

    function renderResultsSidebarOnly() {
        const cards = summaryCards.children;
        const order = ["FCFS", "SSTF", "SCAN", "C-SCAN", "LOOK", "C-LOOK"];

        Array.from(cards).forEach((card, index) => {
            const algo = order[index];
            if (algo === currentAlgo) {
                card.classList.add('active');
                card.querySelector('.text-sm').classList.replace('text-[var(--text-muted)]', 'text-[var(--text-main)]');
            } else {
                card.classList.remove('active');
                card.querySelector('.text-sm').classList.replace('text-[var(--text-main)]', 'text-[var(--text-muted)]');
            }
        });
    }

    function renderChart(algo, sequence) {
        const ctx = document.getElementById('diskChart').getContext('2d');
        const size = parseInt(document.getElementById('size').value, 10);

        if (window.myChart) {
            window.myChart.destroy();
        }

        const dataPoints = sequence.map((val, idx) => ({ x: val, y: idx }));

        // Create sleek gradient for the area under the curve (if line chart used)
        let gradient = ctx.createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, 'rgba(129, 140, 248, 0.4)');
        gradient.addColorStop(1, 'rgba(129, 140, 248, 0.0)');

        window.myChart = new Chart(ctx, {
            type: 'line', // we use line to apply area fills
            data: {
                datasets: [{
                    label: algo + ' Trajectory',
                    data: dataPoints,
                    borderColor: '#818cf8',
                    backgroundColor: gradient,
                    borderWidth: 2,
                    pointBackgroundColor: '#09090b',
                    pointBorderColor: '#818cf8',
                    pointBorderWidth: 2,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    pointHoverBackgroundColor: '#818cf8',
                    pointHoverBorderColor: '#fff',
                    fill: false, // Turn off fill to just show the neon line connecting dots cleanly
                    tension: 0,
                    stepped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: {
                    padding: { top: 10, bottom: 10, left: 10, right: 10 }
                },
                scales: {
                    x: {
                        type: 'linear',
                        position: 'top',
                        min: 0,
                        max: size - 1,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.05)',
                            drawBorder: false,
                            tickLength: 0
                        },
                        title: {
                            display: true,
                            text: 'Cylinder Extent',
                            color: '#94a3b8',
                            font: { size: 12, weight: '600', family: "'JetBrains Mono', monospace" }
                        },
                        ticks: { color: '#94a3b8', font: { family: "'JetBrains Mono', monospace" } }
                    },
                    y: {
                        type: 'linear',
                        reverse: true,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.05)',
                            drawBorder: false,
                            tickLength: 0
                        },
                        title: { display: false },
                        ticks: {
                            stepSize: 1,
                            precision: 0,
                            color: '#94a3b8',
                            font: { family: "'JetBrains Mono', monospace" },
                            callback: function (val) { return 'OP ' + String(val).padStart(2, '0'); }
                        }
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(9, 9, 11, 0.9)',
                        titleFont: { family: "'Outfit', sans-serif", size: 14, weight: 'bold' },
                        bodyFont: { family: "'JetBrains Mono', monospace", size: 13 },
                        padding: 12,
                        cornerRadius: 8,
                        borderColor: 'rgba(129, 140, 248, 0.3)',
                        borderWidth: 1,
                        callbacks: {
                            title: function () { return null; },
                            label: function (context) {
                                return `Head => Track ${context.parsed.x}`;
                            }
                        }
                    }
                }
            }
        });
    }

    // Modal & Educational Content Logic
    const educationalContent = {
        "request_sequence": {
            title: "Request Sequence",
            body: `<p>A comma-separated array of cylinder indices representing spatial memory locations requesting I/O access.</p>
                   <div class="mt-6 p-4 rounded-xl bg-[rgba(129,140,248,0.1)] border border-[rgba(129,140,248,0.2)]">
                       <h4 class="text-[var(--accent-primary)] font-bold text-sm mb-2 uppercase tracking-widest"><i class="fa-solid fa-cube mr-2"></i> Mental Model</h4>
                       <p class="text-sm">Visualize an autonomous elevator navigating floors. These numbers are the buttons pressed by asynchronous users.</p>
                   </div>`
        },
        "initial_head": {
            title: "Initial Head Vector",
            body: `<p>The definitive starting coordinate (cylinder number) of the disk's physical Read/Write actuator arm prior to executing the sequence.</p>
                   <p class="mt-4 opacity-80">This grounds the algorithms, dictating the immediate delta required for the first operation.</p>`
        },
        "disk_size": {
            title: "Disk Topology (Total Cylinders)",
            body: `<p>The absolute physical boundaries of the disk platter.</p>
                   <p class="mt-4 font-mono text-xs bg-[var(--bg-base)] p-3 rounded-lg border border-[var(--border-subtle)]">Valid Indexing: [0, Size - 1]</p>
                   <p class="mt-4 text-sm opacity-80">Algorithms like SCAN and C-SCAN rely on this absolute upper limit to define their extremity sweep behavior.</p>`
        },
        "direction": {
            title: "Actuator Direction",
            body: `<p>The initial momentum vector for the Read/Write head.</p>
                   <p class="mt-3 text-[var(--accent-primary)] text-sm font-semibold uppercase tracking-widest">Applies to: SCAN, C-SCAN, LOOK, C-LOOK</p>
                   <div class="mt-4 grid grid-cols-2 gap-4">
                     <div class="p-4 rounded-xl border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.02)] text-center">
                        <i class="fa-solid fa-arrow-left text-xl mb-2 text-[var(--text-main)]"></i>
                        <h5 class="font-bold text-white text-sm">Left</h5>
                        <p class="text-xs mt-1">Towards Track 0</p>
                     </div>
                     <div class="p-4 rounded-xl border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.02)] text-center">
                        <i class="fa-solid fa-arrow-right text-xl mb-2 text-[var(--text-main)]"></i>
                        <h5 class="font-bold text-white text-sm">Right</h5>
                        <p class="text-xs mt-1">Towards Max Bound</p>
                     </div>
                   </div>`
        },
        "disk_scheduling": {
            title: "Disk Scheduling Architecture",
            body: `<p>Because physical disks possess mechanical latency due to moving arms (Seek Time) and spinning platters (Rotational Latency), raw processing of requests in order leads to catastrophic performance degradation.</p>
                   <p class="mt-4"><strong>Disk Scheduling Algorithms</strong> act as spatial optimizers. By dynamically reordering the execution queue, the OS drastically minimizes actuator travel, maximizing I/O bandwidth and system throughput.</p>`
        },
        "total_seek_time": {
            title: "Total Seek Delta",
            body: `<p>The absolute scalar distance the physical actuator had to traverse to resolve the entire operational queue.</p>
                   <div class="mt-6 bg-[var(--bg-base)] p-4 rounded-xl border border-[var(--border-subtle)] font-mono text-sm">
                       <span class="text-[var(--accent-primary)] font-bold">∑</span> | Request<sub>n</sub> - Request<sub>n-1</sub> |
                   </div>
                   <p class="mt-4 text-sm text-[var(--text-main)]"><i class="fa-solid fa-bolt text-[var(--accent-primary)] mr-2"></i><strong>Metric:</strong> Lower delta equates to superior optimization and reduced mechanical latency.</p>`
        },
        "seek_sequence": {
            title: "Computed Trajectory",
            body: `<p>The deterministic, optimized array of cylinder coordinates ordered chronologically based on the heuristic logic of the active algorithm.</p>`
        },
        "algo_FCFS": {
            title: "FCFS (First-Come, First-Served)",
            body: `<p>The primitive standard. Executes requests sequentially based strictly on their arrival timestamp.</p>
                   <div class="mt-6 flex flex-col sm:flex-row gap-4">
                       <div class="flex-1 border-l-2 border-emerald-500 pl-4">
                           <p class="font-bold text-white text-sm uppercase tracking-widest mb-2">Advantages</p>
                           <p class="text-sm opacity-80">Absolute fairness. Zero algorithmic overhead. Immune to starvation.</p>
                       </div>
                       <div class="flex-1 border-l-2 border-rose-500 pl-4">
                           <p class="font-bold text-white text-sm uppercase tracking-widest mb-2">Drawbacks</p>
                           <p class="text-sm opacity-80">Disastrous seek times due to wild, unpredictable arm swings across the platter.</p>
                       </div>
                   </div>`
        },
        "algo_SSTF": {
            title: "SSTF (Shortest Seek Time First)",
            body: `<p>Greedy optimization. Conceptually similar to Dijkstra's—it continuously selects the pending request possessing the minimal delta from the current head coordinate.</p>
                   <div class="mt-6 flex flex-col sm:flex-row gap-4">
                       <div class="flex-1 border-l-2 border-emerald-500 pl-4">
                           <p class="font-bold text-white text-sm uppercase tracking-widest mb-2">Advantages</p>
                           <p class="text-sm opacity-80">Massively reduces total seek delta. Exponentially higher throughput than FCFS.</p>
                       </div>
                       <div class="flex-1 border-l-2 border-rose-500 pl-4">
                           <p class="font-bold text-white text-sm uppercase tracking-widest mb-2">Drawbacks</p>
                           <p class="text-sm opacity-80">Susceptible to <strong class="text-rose-400">Starvation</strong>. Extreme ends of the disk may be continually ignored if central requests keep arriving.</p>
                       </div>
                   </div>`
        },
        "algo_SCAN": {
            title: "SCAN (The Elevator Heuristic)",
            body: `<p>The arm sweeps linearly in one direction, resolving all requests in its path until it hits the <strong>absolute physical boundary</strong> of the disk. It then reverses the vector and sweeps back.</p>
                   <div class="mt-6 flex flex-col sm:flex-row gap-4">
                       <div class="flex-1 border-l-2 border-emerald-500 pl-4">
                           <p class="font-bold text-white text-sm uppercase tracking-widest mb-2">Advantages</p>
                           <p class="text-sm opacity-80">High throughput, bounded variance, entirely eliminates starvation.</p>
                       </div>
                       <div class="flex-1 border-l-2 border-rose-500 pl-4">
                           <p class="font-bold text-white text-sm uppercase tracking-widest mb-2">Drawbacks</p>
                           <p class="text-sm opacity-80">Inefficient. Forces the actuator to the extreme track even if the final request was encountered earlier.</p>
                       </div>
                   </div>`
        },
        "algo_C-SCAN": {
            title: "C-SCAN (Circular SCAN)",
            body: `<p>A variant of SCAN treating the disk as a wrapped cylinder. It sweeps in one direction to the boundary, then executes an immediate <strong>fast-return</strong> to the opposite boundary <em>without</em> servicing requests on the return.</p>
                   <div class="mt-6 bg-[rgba(255,255,255,0.02)] p-4 rounded-xl border border-[var(--border-subtle)]">
                       <p class="font-bold text-white text-sm uppercase tracking-widest mb-2 text-[var(--accent-primary)]">Why Fast-Return?</p>
                       <p class="text-sm opacity-80">It guarantees an identical expected wait time for all tracks, whereas standard SCAN unfairly favors center tracks.</p>
                   </div>`
        },
        "algo_LOOK": {
            title: "LOOK Optimization",
            body: `<p>The intelligent evolution of SCAN. Instead of blindly sweeping to the physical track limits, the actuator utilizes a look-ahead mechanism.</p>
                   <p class="mt-4 p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm">
                       It only sweeps as far as the <strong>final pending request</strong> in the current vector, then immediately reverses. This saves crucial milliseconds by trimming dead space.
                   </p>`
        },
        "algo_C-LOOK": {
            title: "C-LOOK Optimization",
            body: `<p>The apex of the SCAN family. Merges the circular fairness of C-SCAN with the intelligent look-ahead of LOOK.</p>
                   <ul class="mt-4 list-disc ml-5 space-y-2 text-sm opacity-80">
                       <li>Sweeps only to the last request in the current direction.</li>
                       <li>Fast-returns strictly to the first request at the opposite end, not track 0.</li>
                   </ul>`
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

        // Remove display none, but keep opacity 0
        infoModal.classList.remove('hidden');
        infoModal.classList.add('flex');

        // Force reflow
        void infoModal.offsetWidth;

        // Apply classes to fade in
        infoModal.classList.remove('opacity-0');
        infoModal.classList.add('opacity-100');

        // Keep backdrop pointer events tight
        infoModal.classList.replace('pointer-events-none', 'pointer-events-auto');

        modalContentWrapper.classList.remove('hidden');
        modalContentWrapper.classList.add('modal-enter');
        modalContentWrapper.classList.remove('modal-exit');
    }

    function closeInfoModal() {
        infoModal.classList.remove('opacity-100');
        infoModal.classList.add('opacity-0');
        infoModal.classList.replace('pointer-events-auto', 'pointer-events-none');

        modalContentWrapper.classList.remove('modal-enter');
        modalContentWrapper.classList.add('modal-exit');

        setTimeout(() => {
            infoModal.classList.add('hidden');
            infoModal.classList.remove('flex');
            modalContentWrapper.classList.add('hidden');
        }, 300);
    }

    closeModalBtn.addEventListener('click', closeInfoModal);
    modalBackdrop.addEventListener('click', closeInfoModal);

    function attachInfoListeners() {
        // Clone and replace to prevent duplicate events on re-renders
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

});
