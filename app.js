const App = {
    data: {
        tasks: [],
        resources: [],
        tags: [],
        teamMembers: [],
        settings: {
            theme: 'light',
            githubToken: '',
            gistId: '',
            username: '我'
        }
    },
    currentPage: 'dashboard',
    chart: null,
    chartLoaded: false,

    init() {
        this.loadData();
        this.setupEventListeners();
        this.applyTheme();
        this.navigate('dashboard');
        this.updateStats();

        if (typeof Chart !== 'undefined') {
            this.chartLoaded = true;
        } else {
            const checkChart = setInterval(() => {
                if (typeof Chart !== 'undefined') {
                    this.chartLoaded = true;
                    clearInterval(checkChart);
                }
            }, 100);
        }
    },

    loadData() {
        const saved = localStorage.getItem('studyhelper_data');
        if (saved) {
            this.data = JSON.parse(saved);
            if (!this.data.teamMembers) this.data.teamMembers = [];
            if (!this.data.settings.username) this.data.settings.username = '我';
        } else {
            this.saveData();
        }
    },

    saveData() {
        localStorage.setItem('studyhelper_data', JSON.stringify(this.data));
    },

    setupEventListeners() {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const page = item.dataset.page;
                this.navigate(page);
            });
        });

        document.getElementById('themeToggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        document.getElementById('modalClose').addEventListener('click', () => {
            this.closeModal();
        });

        document.getElementById('modal').addEventListener('click', (e) => {
            if (e.target.id === 'modal') {
                this.closeModal();
            }
        });

        document.getElementById('globalSearch').addEventListener('input', (e) => {
            this.handleSearch(e.target.value);
        });
    },

    navigate(page) {
        this.currentPage = page;
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.page === page);
        });

        const titles = {
            dashboard: '仪表盘',
            plan: '进度规划',
            resources: '资料库',
            team: '队友协作',
            settings: '设置'
        };
        document.getElementById('pageTitle').textContent = titles[page];

        const renderers = {
            dashboard: () => this.renderDashboard(),
            plan: () => this.renderPlan(),
            resources: () => this.renderResources(),
            team: () => this.renderTeam(),
            settings: () => this.renderSettings()
        };

        renderers[page]();
    },

    applyTheme() {
        const theme = this.data.settings.theme || 'light';
        document.documentElement.setAttribute('data-theme', theme);
        const icon = document.querySelector('#themeToggle i');
        icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    },

    toggleTheme() {
        const current = this.data.settings.theme || 'light';
        this.data.settings.theme = current === 'light' ? 'dark' : 'light';
        this.applyTheme();
        this.saveData();
    },

    openModal(title, body, footer) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalBody').innerHTML = body;
        document.getElementById('modalFooter').innerHTML = footer;
        document.getElementById('modal').classList.add('show');
    },

    closeModal() {
        document.getElementById('modal').classList.remove('show');
    },

    renderDashboard() {
        const tasks = this.data.tasks;
        const completed = tasks.filter(t => t.completed).length;
        const pending = tasks.filter(t => !t.completed).length;
        const teamCount = this.data.teamMembers.length;

        const today = new Date();
        const weekData = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            const count = tasks.filter(t => t.completedDate && t.completedDate.startsWith(dateStr)).length;
            weekData.push(count);
        }

        const todoHTML = tasks.filter(t => !t.completed).slice(0, 5).map(task => `
            <div class="todo-item" onclick="App.toggleTask('${task.id}')">
                <div class="todo-checkbox ${task.completed ? 'checked' : ''}">
                    ${task.completed ? '<i class="fas fa-check"></i>' : ''}
                </div>
                <div class="todo-content">
                    <div class="todo-title">${this.escapeHtml(task.title)}</div>
                    <div class="todo-meta">${task.assignee ? '👤 ' + this.escapeHtml(task.assignee) : ''} ${task.deadline ? ' | ' + task.deadline : ''}</div>
                </div>
            </div>
        `).join('');

        const teamActivityHTML = this.data.teamMembers.slice(0, 3).map(member => `
            <div class="team-member-card">
                <div class="member-avatar">${member.name.charAt(0)}</div>
                <div class="member-info">
                    <div class="member-name">${this.escapeHtml(member.name)}</div>
                    <div class="member-stats">${member.completedTasks || 0} 任务完成</div>
                </div>
            </div>
        `).join('');

        const html = `
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-icon primary"><i class="fas fa-tasks"></i></div>
                    <div class="stat-info">
                        <h3>${tasks.length}</h3>
                        <p>总任务数</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon success"><i class="fas fa-check-circle"></i></div>
                    <div class="stat-info">
                        <h3>${completed}</h3>
                        <p>已完成</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon warning"><i class="fas fa-clock"></i></div>
                    <div class="stat-info">
                        <h3>${pending}</h3>
                        <p>待完成</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon accent"><i class="fas fa-users"></i></div>
                    <div class="stat-info">
                        <h3>${teamCount}</h3>
                        <p>队友数量</p>
                    </div>
                </div>
            </div>

            <div class="dashboard-grid">
                <div class="card">
                    <div class="card-header">
                        <div class="card-title"><i class="fas fa-chart-line"></i> 7天完成任务趋势</div>
                    </div>
                    <div class="chart-container">
                        <canvas id="trendChart"></canvas>
                    </div>
                </div>

                <div class="card todo-section">
                    <div class="card-header">
                        <div class="card-title"><i class="fas fa-list-check"></i> 待办事项</div>
                        <button class="btn btn-sm btn-primary" onclick="App.showAddTaskModal()">
                            <i class="fas fa-plus"></i> 添加
                        </button>
                    </div>
                    ${todoHTML || '<div class="empty-state"><i class="fas fa-inbox"></i><p>暂无待办事项</p></div>'}
                </div>
            </div>

            ${teamCount > 0 ? `
            <div class="card" style="margin-top: 24px;">
                <div class="card-header">
                    <div class="card-title"><i class="fas fa-users"></i> 队友动态</div>
                </div>
                <div class="team-grid">
                    ${teamActivityHTML}
                </div>
            </div>
            ` : ''}

            <div class="quick-actions">
                <div class="quick-action" onclick="App.navigate('plan')">
                    <i class="fas fa-plus-circle" style="background: rgba(59, 130, 246, 0.1); color: var(--primary);"></i>
                    <span>新建任务</span>
                </div>
                <div class="quick-action" onclick="App.navigate('team')">
                    <i class="fas fa-user-plus" style="background: rgba(244, 114, 182, 0.1); color: var(--accent);"></i>
                    <span>邀请队友</span>
                </div>
                <div class="quick-action" onclick="App.navigate('resources')">
                    <i class="fas fa-cloud-upload-alt" style="background: rgba(6, 182, 212, 0.1); color: var(--secondary);"></i>
                    <span>上传资料</span>
                </div>
                <div class="quick-action" onclick="App.syncWithGithub()">
                    <i class="fas fa-sync-alt" style="background: rgba(34, 197, 94, 0.1); color: var(--success);"></i>
                    <span>同步数据</span>
                </div>
            </div>
        `;

        document.getElementById('contentArea').innerHTML = html;

        const waitForChart = () => {
            if (typeof Chart !== 'undefined') {
                this.renderChart(weekData);
            } else {
                setTimeout(waitForChart, 100);
            }
        };
        waitForChart();
    },

    renderChart(data) {
        const ctx = document.getElementById('trendChart');
        if (!ctx) return;
        if (typeof Chart === 'undefined') return;

        if (this.chart) {
            this.chart.destroy();
        }

        const labels = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            labels.push(`${d.getMonth() + 1}/${d.getDate()}`);
        }

        this.chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: '完成任务数',
                    data: data,
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#3b82f6',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 }
                    }
                }
            }
        });
    },

    renderPlan() {
        const tasks = this.data.tasks;
        
        const taskHTML = tasks.map(task => `
            <div class="task-item">
                <div class="task-priority ${task.priority}"></div>
                <div class="task-info">
                    <div class="task-title ${task.completed ? 'completed' : ''}">${this.escapeHtml(task.title)}</div>
                    <div class="task-desc">${this.escapeHtml(task.description || '暂无描述')}</div>
                    <div class="task-meta">
                        <span class="task-tag"><i class="fas fa-flag"></i> ${task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}</span>
                        ${task.assignee ? `<span class="task-tag"><i class="fas fa-user"></i> ${this.escapeHtml(task.assignee)}</span>` : ''}
                        ${task.deadline ? `<span class="task-tag"><i class="fas fa-calendar"></i> ${task.deadline}</span>` : ''}
                        ${task.category ? `<span class="task-tag"><i class="fas fa-tag"></i> ${this.escapeHtml(task.category)}</span>` : ''}
                    </div>
                </div>
                <div class="task-actions">
                    <button class="btn btn-icon btn-secondary" onclick="App.toggleTask('${task.id}')" title="${task.completed ? '标记未完成' : '标记完成'}">
                        <i class="fas fa-check"></i>
                    </button>
                    <button class="btn btn-icon btn-secondary" onclick="App.editTask('${task.id}')" title="编辑">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-icon btn-danger" onclick="App.deleteTask('${task.id}')" title="删除">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');

        const html = `
            <div class="page-header">
                <h2>进度规划</h2>
                <button class="btn btn-primary" onclick="App.showAddTaskModal()">
                    <i class="fas fa-plus"></i> 新建任务
                </button>
            </div>

            <div class="filter-bar">
                <button class="filter-btn active" onclick="App.filterTasks('all')">全部</button>
                <button class="filter-btn" onclick="App.filterTasks('pending')">待完成</button>
                <button class="filter-btn" onclick="App.filterTasks('completed')">已完成</button>
            </div>

            <div class="task-list">
                ${taskHTML || '<div class="empty-state"><i class="fas fa-tasks"></i><h3>暂无任务</h3><p>点击"新建任务"开始规划备赛进度</p></div>'}
            </div>
        `;

        document.getElementById('contentArea').innerHTML = html;
    },

    filterTasks(filter) {
        document.querySelectorAll('.filter-btn').forEach((btn, idx) => {
            btn.classList.toggle('active', 
                (filter === 'all' && idx === 0) ||
                (filter === 'pending' && idx === 1) ||
                (filter === 'completed' && idx === 2)
            );
        });

        let filteredTasks = this.data.tasks;
        if (filter === 'pending') filteredTasks = this.data.tasks.filter(t => !t.completed);
        if (filter === 'completed') filteredTasks.filter(t => t = this.data.tasks.completed);

        const taskHTML = filteredTasks.map(task => `
            <div class="task-item">
                <div class="task-priority ${task.priority}"></div>
                <div class="task-info">
                    <div class="task-title ${task.completed ? 'completed' : ''}">${this.escapeHtml(task.title)}</div>
                    <div class="task-desc">${this.escapeHtml(task.description || '暂无描述')}</div>
                    <div class="task-meta">
                        <span class="task-tag"><i class="fas fa-flag"></i> ${task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}</span>
                        ${task.assignee ? `<span class="task-tag"><i class="fas fa-user"></i> ${this.escapeHtml(task.assignee)}</span>` : ''}
                        ${task.deadline ? `<span class="task-tag"><i class="fas fa-calendar"></i> ${task.deadline}</span>` : ''}
                    </div>
                </div>
                <div class="task-actions">
                    <button class="btn btn-icon btn-secondary" onclick="App.toggleTask('${task.id}')">
                        <i class="fas fa-check"></i>
                    </button>
                    <button class="btn btn-icon btn-secondary" onclick="App.editTask('${task.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-icon btn-danger" onclick="App.deleteTask('${task.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');

        const taskList = document.querySelector('.task-list');
        if (taskList) {
            taskList.innerHTML = taskHTML || '<div class="empty-state"><i class="fas fa-tasks"></i><p>暂无任务</p></div>';
        }
    },

    showAddTaskModal(task = null) {
        const isEdit = !!task;
        
        const memberOptions = this.data.teamMembers.map(m => 
            `<option value="${this.escapeHtml(m.name)}" ${isEdit && task.assignee === m.name ? 'selected' : ''}>${this.escapeHtml(m.name)}</option>`
        ).join('');

        const body = `
            <form id="taskForm">
                <div class="form-group">
                    <label>任务标题 *</label>
                    <input type="text" id="taskTitle" value="${isEdit ? this.escapeHtml(task.title) : ''}" required>
                </div>
                <div class="form-group">
                    <label>任务描述</label>
                    <textarea id="taskDesc">${isEdit ? this.escapeHtml(task.description || '') : ''}</textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>优先级</label>
                        <select id="taskPriority">
                            <option value="low" ${isEdit && task.priority === 'low' ? 'selected' : ''}>低</option>
                            <option value="medium" ${isEdit && task.priority === 'medium' ? 'selected' : ''}>中</option>
                            <option value="high" ${isEdit && task.priority === 'high' ? 'selected' : ''}>高</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>指派给</label>
                        <select id="taskAssignee">
                            <option value="">未分配</option>
                            <option value="${this.data.settings.username}" ${isEdit && task.assignee === this.data.settings.username ? 'selected' : ''}>${this.escapeHtml(this.data.settings.username)}</option>
                            ${memberOptions}
                        </select>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>分类</label>
                        <select id="taskCategory">
                            <option value="">无分类</option>
                            <option value="算法" ${isEdit && task.category === '算法' ? 'selected' : ''}>算法</option>
                            <option value="数据结构" ${isEdit && task.category === '数据结构' ? 'selected' : ''}>数据结构</option>
                            <option value="动态规划" ${isEdit && task.category === '动态规划' ? 'selected' : ''}>动态规划</option>
                            <option value="刷题" ${isEdit && task.category === '刷题' ? 'selected' : ''}>刷题</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>截止日期</label>
                        <input type="date" id="taskDeadline" value="${isEdit ? task.deadline || '' : ''}">
                    </div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="App.closeModal()">取消</button>
            <button class="btn btn-primary" onclick="App.saveTask(${isEdit ? `'${task.id}'` : 'null'})">${isEdit ? '保存修改' : '添加任务'}</button>
        `;

        this.openModal(isEdit ? '编辑任务' : '新建任务', body, footer);
    },

    saveTask(editId = null) {
        const title = document.getElementById('taskTitle').value.trim();
        const description = document.getElementById('taskDesc').value.trim();
        const priority = document.getElementById('taskPriority').value;
        const assignee = document.getElementById('taskAssignee').value;
        const category = document.getElementById('taskCategory').value;
        const deadline = document.getElementById('taskDeadline').value;

        if (!title) {
            alert('请输入任务标题');
            return;
        }

        if (editId) {
            const task = this.data.tasks.find(t => t.id === editId);
            if (task) {
                task.title = title;
                task.description = description;
                task.priority = priority;
                task.assignee = assignee;
                task.category = category;
                task.deadline = deadline;
            }
        } else {
            const newTask = {
                id: 'task_' + Date.now(),
                title,
                description,
                priority,
                assignee,
                category,
                deadline,
                completed: false,
                createdAt: new Date().toISOString(),
                createdBy: this.data.settings.username
            };
            this.data.tasks.push(newTask);
        }

        this.saveData();
        this.closeModal();
        this.navigate(this.currentPage);
    },

    editTask(id) {
        const task = this.data.tasks.find(t => t.id === id);
        if (task) {
            this.showAddTaskModal(task);
        }
    },

    toggleTask(id) {
        const task = this.data.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            if (task.completed) {
                task.completedDate = new Date().toISOString();
                task.completedBy = this.data.settings.username;
            } else {
                task.completedDate = null;
                task.completedBy = null;
            }
            this.saveData();
            this.navigate(this.currentPage);
        }
    },

    deleteTask(id) {
        if (confirm('确定要删除这个任务吗？')) {
            this.data.tasks = this.data.tasks.filter(t => t.id !== id);
            this.saveData();
            this.navigate(this.currentPage);
        }
    },

    renderResources() {
        const resources = this.data.resources;
        const folders = [...new Set(resources.map(r => r.folder).filter(Boolean))];

        const folderHTML = folders.map(folder => {
            const count = resources.filter(r => r.folder === folder).length;
            return `
                <div class="folder-item" onclick="App.filterByFolder('${this.escapeHtml(folder)}')">
                    <i class="fas fa-folder"></i>
                    <span>${this.escapeHtml(folder)}</span>
                    <span class="count">${count}</span>
                </div>
            `;
        }).join('');

        const resourceHTML = resources.map(r => `
            <div class="resource-item" onclick="${r.type === 'link' ? `window.open('${this.escapeHtml(r.url)}', '_blank')` : `App.downloadResource('${r.id}')`}">
                <div class="resource-icon ${r.type}">
                    <i class="fas fa-${r.type === 'link' ? 'link' : 'file-alt'}"></i>
                </div>
                <div class="resource-name">${this.escapeHtml(r.name)}</div>
                <div class="resource-meta">${r.folder || '未分类'} · ${r.uploadedBy || '未知'} · ${new Date(r.createdAt).toLocaleDateString()}</div>
            </div>
        `).join('');

        const html = `
            <div class="page-header">
                <h2>资料库</h2>
                <button class="btn btn-primary" onclick="App.showAddResourceModal()">
                    <i class="fas fa-plus"></i> 添加资料
                </button>
            </div>

            ${folders.length ? `<div class="folder-tree">${folderHTML}</div>` : ''}

            <div class="resources-grid">
                ${resourceHTML || '<div class="empty-state"><i class="fas fa-folder-open"></i><h3>暂无资料</h3><p>点击"添加资料"上传学习资料</p></div>'}
            </div>
        `;

        document.getElementById('contentArea').innerHTML = html;
    },

    filterByFolder(folder) {
        const resources = this.data.resources.filter(r => r.folder === folder);
        const resourceHTML = resources.map(r => `
            <div class="resource-item" onclick="${r.type === 'link' ? `window.open('${this.escapeHtml(r.url)}', '_blank')` : `App.downloadResource('${r.id}')`}">
                <div class="resource-icon ${r.type}">
                    <i class="fas fa-${r.type === 'link' ? 'link' : 'file-alt'}"></i>
                </div>
                <div class="resource-name">${this.escapeHtml(r.name)}</div>
                <div class="resource-meta">${r.folder || '未分类'} · ${r.uploadedBy || '未知'} · ${new Date(r.createdAt).toLocaleDateString()}</div>
            </div>
        `).join('');

        document.querySelector('.resources-grid').innerHTML = resourceHTML || '<div class="empty-state"><p>该文件夹暂无资料</p></div>';
    },

    showAddResourceModal() {
        const body = `
            <form id="resourceForm">
                <div class="form-group">
                    <label>资料名称 *</label>
                    <input type="text" id="resName" required>
                </div>
                <div class="form-group">
                    <label>类型</label>
                    <select id="resType" onchange="App.toggleResourceFields()">
                        <option value="file">文件</option>
                        <option value="link">链接</option>
                    </select>
                </div>
                <div class="form-group" id="resFileGroup">
                    <label>选择文件</label>
                    <input type="file" id="resFile">
                </div>
                <div class="form-group" id="resUrlGroup" style="display:none;">
                    <label>链接地址</label>
                    <input type="url" id="resUrl" placeholder="https://">
                </div>
                <div class="form-group">
                    <label>文件夹分类</label>
                    <input type="text" id="resFolder" placeholder="算法笔记/历年真题/..." list="folders">
                    <datalist id="folders">
                        ${[...new Set(this.data.resources.map(r => r.folder).filter(Boolean))].map(f => `<option value="${this.escapeHtml(f)}">`).join('')}
                    </datalist>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="App.closeModal()">取消</button>
            <button class="btn btn-primary" onclick="App.saveResource()">添加资料</button>
        `;

        this.openModal('添加资料', body, footer);
    },

    toggleResourceFields() {
        const type = document.getElementById('resType').value;
        document.getElementById('resFileGroup').style.display = type === 'file' ? 'block' : 'none';
        document.getElementById('resUrlGroup').style.display = type === 'link' ? 'block' : 'none';
    },

    async saveResource() {
        const name = document.getElementById('resName').value.trim();
        const type = document.getElementById('resType').value;
        const folder = document.getElementById('resFolder').value.trim();

        if (!name) {
            alert('请输入资料名称');
            return;
        }

        let url = '';
        if (type === 'link') {
            url = document.getElementById('resUrl').value.trim();
            if (!url) {
                alert('请输入链接地址');
                return;
            }
        } else {
            const fileInput = document.getElementById('resFile');
            if (fileInput.files.length > 0) {
                const file = fileInput.files[0];
                url = await this.fileToBase64(file);
            }
        }

        const newRes = {
            id: 'res_' + Date.now(),
            name,
            type,
            url,
            folder,
            uploadedBy: this.data.settings.username,
            createdAt: new Date().toISOString()
        };

        this.data.resources.push(newRes);
        this.saveData();
        this.closeModal();
        this.navigate(this.currentPage);
    },

    fileToBase64(file) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
        });
    },

    downloadResource(id) {
        const res = this.data.resources.find(r => r.id === id);
        if (!res || !res.url) return;

        if (res.url.startsWith('data:')) {
            const a = document.createElement('a');
            a.href = res.url;
            a.download = res.name;
            a.click();
        } else {
            window.open(res.url, '_blank');
        }
    },

    renderTeam() {
        const members = this.data.teamMembers;
        
        const memberHTML = members.map(member => {
            const memberTasks = this.data.tasks.filter(t => t.assignee === member.name);
            const completed = memberTasks.filter(t => t.completed).length;
            const pending = memberTasks.filter(t => !t.completed).length;
            
            return `
                <div class="team-card">
                    <div class="team-card-header">
                        <div class="team-avatar">${member.name.charAt(0)}</div>
                        <div class="team-info">
                            <div class="team-name">${this.escapeHtml(member.name)}</div>
                            <div class="team-role">${member.role || '队友'}</div>
                        </div>
                    </div>
                    <div class="team-stats">
                        <div class="team-stat">
                            <span class="stat-num">${completed}</span>
                            <span class="stat-label">已完成</span>
                        </div>
                        <div class="team-stat">
                            <span class="stat-num">${pending}</span>
                            <span class="stat-label">进行中</span>
                        </div>
                    </div>
                    <div class="team-actions">
                        <button class="btn btn-sm btn-secondary" onclick="App.editMember('${member.name}')">
                            <i class="fas fa-edit"></i> 编辑
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="App.removeMember('${member.name}')">
                            <i class="fas fa-trash"></i> 移除
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        const gistId = this.data.settings.gistId;
        const shareLink = gistId ? `${window.location.origin}${window.location.pathname}?gist=${gistId}` : '';

        const html = `
            <div class="page-header">
                <h2>队友协作</h2>
                <button class="btn btn-primary" onclick="App.showAddMemberModal()">
                    <i class="fas fa-user-plus"></i> 添加队友
                </button>
            </div>

            <div class="card" style="margin-bottom: 24px;">
                <div class="card-header">
                    <div class="card-title"><i class="fas fa-link"></i> 分享给队友</div>
                </div>
                <p style="color: var(--text-muted); margin-bottom: 16px;">
                    配置 GitHub Gist 后，可以将链接分享给队友一起同步数据。
                </p>
                ${gistId ? `
                <div style="display: flex; gap: 12px; align-items: center;">
                    <input type="text" value="${shareLink}" readonly style="flex: 1; padding: 10px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--bg-main); color: var(--text-primary);">
                    <button class="btn btn-secondary" onclick="App.copyShareLink()">
                        <i-copy"></i> 复制
                    </button>
                </div>
                <p style="font-size: 12px; color: var(--text-muted); margin-top: 8px;">
                    队友打开链接后，在设置中配置相同的 Gist ID 即可同步
                </p>
                ` : '<p style="color: var(--warning);">请先在设置中配置 GitHub 同步功能</p>'}
            </div>

            <div class="team-grid">
                <div class="team-card" style="border: 2px dashed var(--border);">
                    <div class="team-card-header">
                        <div class="team-avatar" style="background: var(--primary);">${this.data.settings.username.charAt(0)}</div>
                        <div class="team-info">
                            <div class="team-name">${this.escapeHtml(this.data.settings.username)} (我)</div>
                            <div class="team-role">队长</div>
                        </div>
                    </div>
                    <div class="team-stats">
                        <div class="team-stat">
                            <span class="stat-num">${this.data.tasks.filter(t => t.assignee === this.data.settings.username && t.completed).length}</span>
                            <span class="stat-label">已完成</span>
                        </div>
                        <div class="team-stat">
                            <span class="stat-num">${this.data.tasks.filter(t => t.assignee === this.data.settings.username && !t.completed).length}</span>
                            <span class="stat-label">进行中</span>
                        </div>
                    </div>
                </div>
                ${memberHTML}
            </div>

            ${members.length === 0 ? '<div class="empty-state"><i class="fas fa-users"></i><h3>暂无队友</h3><p>添加队友一起备赛吧！</p></div>' : ''}
        `;

        document.getElementById('contentArea').innerHTML = html;
    },

    showAddMemberModal(member = null) {
        const isEdit = !!member;
        const body = `
            <form id="memberForm">
                <div class="form-group">
                    <label>队友名称 *</label>
                    <input type="text" id="memberName" value="${isEdit ? this.escapeHtml(member.name) : ''}" required>
                </div>
                <div class="form-group">
                    <label>角色</label>
                    <select id="memberRole">
                        <option value="队友" ${isEdit && member.role === '队友' ? 'selected' : ''}>队友</option>
                        <option value="副队长" ${isEdit && member.role === '副队长' ? 'selected' : ''}>副队长</option>
                        <option value="组员" ${isEdit && member.role === '组员' ? 'selected' : ''}>组员</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>备注</label>
                    <textarea id="memberNote">${isEdit ? this.escapeHtml(member.note || '') : ''}</textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="App.closeModal()">取消</button>
            <button class="btn btn-primary" onclick="App.saveMember(${isEdit ? `'${member.name}'` : 'null'})">${isEdit ? '保存' : '添加队友'}</button>
        `;

        this.openModal(isEdit ? '编辑队友' : '添加队友', body, footer);
    },

    saveMember(editName = null) {
        const name = document.getElementById('memberName').value.trim();
        const role = document.getElementById('memberRole').value;
        const note = document.getElementById('memberNote').value.trim();

        if (!name) {
            alert('请输入队友名称');
            return;
        }

        if (editName) {
            const member = this.data.teamMembers.find(m => m.name === editName);
            if (member) {
                member.name = name;
                member.role = role;
                member.note = note;
            }
        } else {
            const newMember = {
                name,
                role,
                note,
                addedAt: new Date().toISOString()
            };
            this.data.teamMembers.push(newMember);
        }

        this.saveData();
        this.closeModal();
        this.navigate('team');
    },

    editMember(name) {
        const member = this.data.teamMembers.find(m => m.name === name);
        if (member) {
            this.showAddMemberModal(member);
        }
    },

    removeMember(name) {
        if (confirm(`确定要移除队友 "${name}" 吗？`)) {
            this.data.teamMembers = this.data.teamMembers.filter(m => m.name !== name);
            this.data.tasks = this.data.tasks.map(t => {
                if (t.assignee === name) t.assignee = '';
                return t;
            });
            this.saveData();
            this.navigate('team');
        }
    },

    copyShareLink() {
        const gistId = this.data.settings.gistId;
        if (!gistId) return;
        
        const link = `${window.location.origin}${window.location.pathname}?gist=${gistId}`;
        navigator.clipboard.writeText(link).then(() => {
            alert('链接已复制到剪贴板！');
        });
    },

    renderSettings() {
        const isGitHubConfigured = this.data.settings.githubToken && this.data.settings.gistId;

        const html = `
            <div class="card settings-section">
                <h3><i class="fas fa-palette"></i> 外观</h3>
                <div class="settings-item">
                    <div class="settings-item-info">
                        <h4>深色模式</h4>
                        <p>切换深色/浅色主题</p>
                    </div>
                    <div class="toggle-switch ${this.data.settings.theme === 'dark' ? 'active' : ''}" onclick="App.toggleTheme()"></div>
                </div>
            </div>

            <div class="card settings-section">
                <h3><i class="fas fa-user"></i> 个人设置</h3>
                <div class="form-group">
                    <label>我的昵称</label>
                    <input type="text" id="username" value="${this.escapeHtml(this.data.settings.username)}" onchange="App.saveUsername()">
                </div>
            </div>

            <div class="card settings-section">
                <h3><i class="fab fa-github"></i> GitHub 同步</h3>
                <p style="color: var(--text-muted); margin-bottom: 16px; font-size: 14px;">
                    配置 GitHub Gist 实现数据同步，多人共享使用同一 Gist 即可实现数据共享。
                </p>
                <div class="settings-item">
                    <div class="settings-item-info">
                        <h4>GitHub Token</h4>
                        <p>${isGitHubConfigured ? '已配置' : '用于访问 Gist'}</p>
                    </div>
                    <button class="btn btn-sm btn-secondary" onclick="App.showGitHubTokenModal()">
                        ${isGitHubConfigured ? '<i class="fas fa-edit"></i> 修改' : '<i class="fas fa-plus"></i> 配置'}
                    </button>
                </div>
                <div class="settings-item">
                    <div class="settings-item-info">
                        <h4>Gist ID</h4>
                        <p>${this.data.settings.gistId ? this.data.settings.gistId.substring(0, 8) + '...' : '未设置'}</p>
                    </div>
                    <button class="btn btn-sm btn-secondary" onclick="App.showGistIdModal()">
                        ${this.data.settings.gistId ? '<i class="fas fa-edit"></i> 修改' : '<i class="fas fa-plus"></i> 设置'}
                    </button>
                </div>
                <div class="backup-buttons">
                    <button class="btn btn-primary" onclick="App.syncWithGithub()" ${!this.data.settings.githubToken ? 'disabled' : ''}>
                        <i class="fas fa-sync"></i> 同步数据
                    </button>
                    <button class="btn btn-secondary" onclick="App.uploadToGithub()" ${!isGitHubConfigured ? 'disabled' : ''}>
                        <i class="fas fa-cloud-upload-alt"></i> 上传
                    </button>
                    <button class="btn btn-secondary" onclick="App.downloadFromGithub()" ${!isGitHubConfigured ? 'disabled' : ''}>
                        <i class="fas fa-cloud-download-alt"></i> 下载
                    </button>
                </div>
            </div>

            <div class="card settings-section">
                <h3><i class="fas fa-database"></i> 数据管理</h3>
                <div class="backup-buttons">
                    <button class="btn btn-secondary" onclick="App.exportData()">
                        <i class="fas fa-file-export"></i> 导出 JSON
                    </button>
                    <button class="btn btn-secondary" onclick="App.importData()">
                        <i class="fas fa-file-import"></i> 导入 JSON
                    </button>
                    <button class="btn btn-danger" onclick="App.clearAllData()">
                        <i class="fas fa-trash"></i> 清空数据
                    </button>
                </div>
                <input type="file" id="importFile" accept=".json" style="display: none;" onchange="App.handleImport(event)">
            </div>

            <div class="card settings-section">
                <h3><i class="fas fa-tags"></i> 标签管理</h3>
                <div class="tag-management">
                    <div class="form-group">
                        <label>添加新标签</label>
                        <div style="display: flex; gap: 12px;">
                            <input type="text" id="newTag" placeholder="输入标签名称" style="flex: 1;">
                            <button class="btn btn-primary" onclick="App.addTag()">添加</button>
                        </div>
                    </div>
                    <div class="tag-list">
                        ${this.data.tags.map(tag => `
                            <span class="tag-item">
                                ${this.escapeHtml(tag)}
                                <span class="tag-remove" onclick="App.removeTag('${this.escapeHtml(tag)}')">&times;</span>
                            </span>
                        `).join('') || '<span style="color: var(--text-muted);">暂无标签</span>'}
                    </div>
                </div>
            </div>
        `;

        document.getElementById('contentArea').innerHTML = html;
    },

    saveUsername() {
        const username = document.getElementById('username').value.trim();
        if (username) {
            this.data.settings.username = username;
            this.saveData();
        }
    },

    showGitHubTokenModal() {
        const body = `
            <div class="form-group">
                <label>GitHub Personal Access Token</label>
                <input type="password" id="githubToken" value="${this.data.settings.githubToken || ''}" placeholder="ghp_xxxx...">
                <p style="font-size: 12px; color: var(--text-muted); margin-top: 8px;">
                    需要 Gist 权限。请在 <a href="https://github.com/settings/tokens" target="_blank">GitHub Settings</a> 生成。
                </p>
            </div>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="App.closeModal()">取消</button>
            <button class="btn btn-primary" onclick="App.saveGitHubToken()">保存</button>
        `;

        this.openModal('配置 GitHub Token', body, footer);
    },

    saveGitHubToken() {
        const token = document.getElementById('githubToken').value.trim();
        this.data.settings.githubToken = token;
        this.saveData();
        this.closeModal();
        this.renderSettings();
    },

    showGistIdModal() {
        const body = `
            <div class="form-group">
                <label>Gist ID</label>
                <input type="text" id="gistId" value="${this.data.settings.gistId || ''}" placeholder="输入已有的 Gist ID">
                <p style="font-size: 12px; color: var(--text-muted); margin-top: 8px;">
                    可以留空创建新 Gist，或输入已有的 Gist ID 实现多人共享。
                </p>
            </div>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="App.closeModal()">取消</button>
            <button class="btn btn-primary" onclick="App.saveGistId()">保存</button>
        `;

        this.openModal('设置 Gist ID', body, footer);
    },

    saveGistId() {
        const gistId = document.getElementById('gistId').value.trim();
        this.data.settings.gistId = gistId;
        this.saveData();
        this.closeModal();
        this.renderSettings();
    },

    async syncWithGithub() {
        if (!this.data.settings.githubToken) {
            alert('请先配置 GitHub Token');
            return;
        }

        try {
            const data = JSON.stringify(this.data, null, 2);
            let gistId = this.data.settings.gistId;

            if (gistId) {
                await this.updateGist(gistId, data);
            } else {
                gistId = await this.createGist(data);
                this.data.settings.gistId = gistId;
                this.saveData();
            }

            alert('同步成功！' + (gistId ? `\nGist ID: ${gistId}` : ''));
            this.renderSettings();
        } catch (error) {
            console.error('Sync error:', error);
            alert('同步失败: ' + error.message);
        }
    },

    async uploadToGithub() {
        await this.syncWithGithub();
    },

    async downloadFromGithub() {
        if (!this.data.settings.githubToken || !this.data.settings.gistId) {
            alert('请先配置 GitHub 信息');
            return;
        }

        try {
            const response = await fetch(`https://api.github.com/gists/${this.data.settings.gistId}`, {
                headers: {
                    'Authorization': `token ${this.data.settings.githubToken}`,
                    'Accept': 'application/vnd.github.v3+json'
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch Gist');
            }

            const gist = await response.json();
            const filename = Object.keys(gist.files)[0];
            const content = gist.files[filename].content;
            const remoteData = JSON.parse(content);

            if (confirm('确定要下载远程数据吗？这将覆盖本地数据。')) {
                this.data = remoteData;
                this.saveData();
                alert('下载成功！');
                this.navigate(this.currentPage);
            }
        } catch (error) {
            console.error('Download error:', error);
            alert('下载失败: ' + error.message);
        }
    },

    async createGist(content) {
        const response = await fetch('https://api.github.com/gists', {
            method: 'POST',
            headers: {
                'Authorization': `token ${this.data.settings.githubToken}`,
                'Accept': 'application/vnd.github.v3+json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                description: 'StudyHelper 竞赛备赛数据 - ' + this.data.settings.username,
                public: false,
                files: {
                    'studyhelper_data.json': { content }
                }
            })
        });

        if (!response.ok) {
            throw new Error('Failed to create Gist');
        }

        const gist = await response.json();
        return gist.id;
    },

    async updateGist(gistId, content) {
        const response = await fetch(`https://api.github.com/gists/${gistId}`, {
            method: 'PATCH',
            headers: {
                'Authorization': `token ${this.data.settings.githubToken}`,
                'Accept': 'application/vnd.github.v3+json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                description: 'StudyHelper 竞赛备赛数据 - ' + this.data.settings.username,
                files: {
                    'studyhelper_data.json': { content }
                }
            })
        });

        if (!response.ok) {
            throw new Error('Failed to update Gist');
        }

        return true;
    },

    exportData() {
        const data = JSON.stringify(this.data, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `studyhelper_backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    },

    importData() {
        document.getElementById('importFile').click();
    },

    handleImport(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importedData = JSON.parse(e.target.result);
                if (confirm('确定要导入数据吗？这将覆盖当前数据。')) {
                    this.data = importedData;
                    this.saveData();
                    alert('导入成功！');
                    this.navigate(this.currentPage);
                }
            } catch (error) {
                alert('导入失败: 文件格式错误');
            }
        };
        reader.readAsText(file);
    },

    clearAllData() {
        if (confirm('确定要清空所有数据吗？此操作不可恢复！')) {
            this.data = {
                tasks: [],
                resources: [],
                tags: [],
                teamMembers: [],
                settings: this.data.settings
            };
            this.saveData();
            this.navigate(this.currentPage);
            alert('数据已清空');
        }
    },

    addTag() {
        const input = document.getElementById('newTag');
        const tag = input.value.trim();
        if (tag && !this.data.tags.includes(tag)) {
            this.data.tags.push(tag);
            this.saveData();
            this.renderSettings();
        }
        input.value = '';
    },

    removeTag(tag) {
        this.data.tags = this.data.tags.filter(t => t !== tag);
        this.saveData();
        this.renderSettings();
    },

    updateStats() {
        if (this.currentPage === 'dashboard') {
            this.renderDashboard();
        }
    },

    handleSearch(query) {
        if (!query.trim()) {
            this.navigate(this.currentPage);
            return;
        }

        query = query.toLowerCase();

        if (this.currentPage === 'plan') {
            const filtered = this.data.tasks.filter(t => 
                t.title.toLowerCase().includes(query) || 
                (t.description && t.description.toLowerCase().includes(query))
            );

            const html = filtered.map(task => `
                <div class="task-item">
                    <div class="task-priority ${task.priority}"></div>
                    <div class="task-info">
                        <div class="task-title ${task.completed ? 'completed' : ''}">${this.escapeHtml(task.title)}</div>
                        <div class="task-desc">${this.escapeHtml(task.description || '暂无描述')}</div>
                    </div>
                    <div class="task-actions">
                        <button class="btn btn-icon btn-secondary" onclick="App.toggleTask('${task.id}')">
                            <i class="fas fa-check"></i>
                        </button>
                        <button class="btn btn-icon btn-danger" onclick="App.deleteTask('${task.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `).join('');

            const container = document.querySelector('.task-list');
            if (container) {
                container.innerHTML = html || '<div class="empty-state"><p>未找到匹配的任务</p></div>';
            }
        }
    },

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const gistParam = urlParams.get('gist');
    if (gistParam) {
        const saved = localStorage.getItem('studyhelper_data');
        if (saved) {
            const data = JSON.parse(saved);
            if (!data.settings) data.settings = {};
            data.settings.gistId = gistParam;
            localStorage.setItem('studyhelper_data', JSON.stringify(data));
        }
    }
    App.init();
});
