/**
 * 挖宝游戏主逻辑类
 */
class TreasureGame {
    constructor() {
        // 地图配置：宽、高、障碍物数量
        this.maps = [
            { width: 6, height: 4, obstacles: 2 }, // 地图1
            { width: 8, height: 4, obstacles: 4 }, // 地图2
            { width: 8, height: 5, obstacles: 5 }, // 地图3
            { width: 9, height: 5, obstacles: 5 }, // 地图4
            { width: 9, height: 5, obstacles: 5 }, // 地图5
            { width: 9, height: 5, obstacles: 5 }  // 地图6
        ];

        this.resetState();
        this.initUI();
    }

    /**
     * 重置游戏状态（用于新游戏或完全重置）
     */
    resetState() {
        this.currentMap = 0;       // 当前地图索引
        this.tokens = 100;         // 初始代币
        this.coins = 0;            // 金币
        this.treasures = 0;        // 当前地图收集的宝藏碎片
        this.inventory = {         // 道具清单
            radar: 0, 
            bomb: 0, 
            shovel: 0, 
            rocket: 0 
        };
        this.isDigging = false;    // 是否处于挖掘模式
        this.selected = null;
        this.buildMap();
    }

    /**
     * 构建当前地图
     */
    buildMap() {
        const cfg = this.maps[this.currentMap];
        const total = cfg.width * cfg.height;
        
        // 空格子占总数的 20%
        const emptyCount = Math.floor(total * 0.2);

        const baseItems = [];
        // 1. 必有 3 个宝藏碎片
        for (let i = 0; i < 3; i++) baseItems.push(this.createItem("treasure"));
        
        // 2. 必有 4 种道具各至少 1 个
        ["radar", "bomb", "shovel", "rocket"].forEach(type => baseItems.push(this.createItem(type)));
        
        // 3. 障碍物
        for (let i = 0; i < cfg.obstacles; i++) baseItems.push(this.createObstacle());
        
        // 4. 空格子
        for (let i = 0; i < emptyCount; i++) baseItems.push(this.createItem("empty"));

        // 5. 剩余全部填充金币
        const fixedCount = baseItems.length;
        const coinCount = Math.max(0, total - fixedCount);
        for (let i = 0; i < coinCount; i++) baseItems.push(this.createItem("coin"));

        // 打乱数组
        this.shuffle(baseItems);

        // 填充网格
        this.grid = [];
        this.revealed = [];
        let index = 0;
        for (let y = 0; y < cfg.height; y++) {
            const row = [];
            const revealRow = [];
            for (let x = 0; x < cfg.width; x++) {
                row.push(baseItems[index++]);
                revealRow.push(false);
            }
            this.grid.push(row);
            this.revealed.push(revealRow);
        }
        this.render();
        this.updateUI();
    }

    createItem(type) {
        const iconMap = {
            treasure: "💎",
            coin: "💰",
            radar: "📡",
            bomb: "💣",
            shovel: "⛏️",
            rocket: "🚀",
            empty: "⬜"
        };
        const value = type === "coin" ? 10 : undefined;
        return { type, icon: iconMap[type], value };
    }

    createObstacle() {
        const pool = ["treasure", "coin", "radar", "bomb", "shovel", "rocket", "empty"];
        const underType = pool[Math.floor(Math.random() * pool.length)];
        return {
            type: "obstacle",
            icon: "🪨",
            cleared: false, // 是否已被挖掘过一次
            underItem: this.createItem(underType)
        };
    }

    shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    initUI() {
        document.getElementById("modal-action").onclick = () => this.handleModal();
    }

    startDig() {
        if (this.tokens <= 0) {
            return this.showToast("代币耗尽，无法继续挖掘！", "warning");
        }
        this.isDigging = true;
        this.showToast("请选择一个格子进行挖掘", "info");
    }

    selectCell(x, y) {
        if (!this.isDigging) return;
        const cellItem = this.grid[y][x];
        // 只有完全揭开（且不是未清理的障碍物）才算不能挖
        // 未清理的障碍物看起来是障碍物，但可以继续挖
        const fullyRevealed = this.revealed[y][x] && !(cellItem.type === "obstacle" && cellItem.cleared);
        
        if (fullyRevealed) {
            return this.showToast("该位置已经被挖过了！", "warning");
        }

        // 高亮选中效果
        document.querySelectorAll(".cell").forEach(c => c.classList.remove("highlight"));
        const el = document.querySelector(`[data-x="${x}"][data-y="${y}"]`);
        if (el) el.classList.add("highlight");
        
        this.dig(x, y);
    }

    dig(x, y) {
        if (!this.isDigging) return;
        this.tokens--;
        this.isDigging = false;

        const item = this.grid[y][x];

        // 第一次挖掘障碍物
        if (item.type === "obstacle" && !item.cleared) {
            item.cleared = true;
            this.showToast("🪨 挡路的巨石！再挖一次才能拿到底下的奖励", "warning");
            this.render();
            this.updateUI();
            return;
        }

        // 第二次挖掘障碍物，或普通挖掘
        if (item.type === "obstacle" && item.cleared) {
            this.claimItem(item.underItem, x, y);
            this.grid[y][x] = item.underItem; // 替换格子内容
            this.revealed[y][x] = true;
        } else {
            this.claimItem(item, x, y);
            this.revealed[y][x] = true;
        }

        this.render();
        this.updateUI();
        this.checkProgress();
    }

    claimItem(item, x, y) {
        switch (item.type) {
            case "treasure":
                this.treasures++;
                this.showToast("💎 找到宝藏碎片！", "success");
                break;
            case "coin":
                this.coins += item.value;
                this.showToast(`💰 获得 ${item.value} 金币`, "success");
                break;
            case "radar":
                this.inventory.radar++;
                this.showToast("📡 雷达扫描 3×3 区域", "info");
                this.useRadar(x, y);
                break;
            case "bomb":
                this.inventory.bomb++;
                this.showToast("💣 炸弹爆破 3×3 区域", "info");
                this.useBomb(x, y);
                break;
            case "rocket":
                this.inventory.rocket++;
                this.showToast("🚀 窜天猴随机炸开一个格子！", "info");
                setTimeout(() => this.useRocket(), 500);
                break;
            case "shovel":
                this.inventory.shovel++;
                this.showToast("⛏️ 金铲子到手！(可以帮助好友)", "success");
                break;
            case "empty":
                this.showToast("这块地空空如也……", "info");
                break;
        }
    }

    /**
     * 雷达：扫描 3x3
     */
    useRadar(cx, cy) {
        const cfg = this.maps[this.currentMap];
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const x = cx + dx;
                const y = cy + dy;
                if (x < 0 || x >= cfg.width || y < 0 || y >= cfg.height) continue;
                
                const item = this.grid[y][x];
                // 如果未揭示，或者是已清理但未再次挖掘的障碍物 -> 显示内容提示
                const isUnrevealed = !this.revealed[y][x];
                const isClearedObstacle = item.type === "obstacle" && item.cleared;
                
                if (isUnrevealed || isClearedObstacle) {
                    const cell = document.querySelector(`[data-x="${x}"][data-y="${y}"]`);
                    if (cell) {
                        cell.classList.add("highlight");
                        // 临时显示图标
                        cell.textContent = item.type === "obstacle" && !item.cleared ? "🪨" : (item.type === "obstacle" ? item.underItem.icon : item.icon);
                    }
                }
            }
        }
    }

    /**
     * 炸弹：炸开 3x3
     * 规则：
     * 1. 普通格子 -> 直接获取
     * 2. 障碍物 -> 直接炸开并获取内容（这里设定为强力炸弹，直接穿透障碍）
     */
    useBomb(cx, cy) {
        const cfg = this.maps[this.currentMap];
        const queue = [];
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const x = cx + dx;
                const y = cy + dy;
                if (x < 0 || x >= cfg.width || y < 0 || y >= cfg.height) continue;
                
                const item = this.grid[y][x];
                // 只要不是已经拿走的东西，都炸
                const alreadyTaken = this.revealed[y][x] && !(item.type === "obstacle" && item.cleared);
                if (!alreadyTaken) {
                    queue.push({ x, y, item });
                }
            }
        }

        // 视觉效果
        queue.forEach(({ x, y }) => {
            const cell = document.querySelector(`[data-x="${x}"][data-y="${y}"]`);
            if (cell) cell.classList.add("highlight");
        });

        setTimeout(() => {
            queue.forEach(({ x, y, item }) => {
                // 炸弹逻辑：如果是障碍物，直接炸出底下物品
                if (item.type === "obstacle") {
                    this.claimItem(item.underItem, x, y);
                    this.grid[y][x] = item.underItem;
                } else {
                    this.claimItem(item, x, y);
                }
                this.revealed[y][x] = true;
            });
            this.render();
            this.updateUI();
            this.checkProgress();
        }, 500);
    }

    /**
     * 窜天猴：随机炸开 1 格
     */
    useRocket() {
        const cfg = this.maps[this.currentMap];
        const targets = [];
        for (let y = 0; y < cfg.height; y++) {
            for (let x = 0; x < cfg.width; x++) {
                const item = this.grid[y][x];
                const fullyRevealed = this.revealed[y][x] && !(item.type === "obstacle" && item.cleared);
                if (!fullyRevealed) targets.push({ x, y });
            }
        }
        
        if (!targets.length) return; // 全都挖完了
        
        const pick = targets[Math.floor(Math.random() * targets.length)];
        const cell = document.querySelector(`[data-x="${pick.x}"][data-y="${pick.y}"]`);
        if (cell) cell.classList.add("highlight");

        setTimeout(() => {
            const item = this.grid[pick.y][pick.x];
            if (item.type === "obstacle") {
                this.claimItem(item.underItem, pick.x, pick.y);
                this.grid[pick.y][pick.x] = item.underItem;
            } else {
                this.claimItem(item, pick.x, pick.y);
            }
            this.revealed[pick.y][pick.x] = true;
            this.render();
            this.updateUI();
            this.checkProgress();
        }, 700);
    }

    checkProgress() {
        if (this.treasures >= 3) {
            if (this.currentMap === this.maps.length - 1) {
                this.showModal("🎉 全部完成！", `你收集了全部碎片，累计金币：${this.coins}`);
                document.getElementById("modal-action").textContent = "重新开始";
            } else {
                this.showModal("解锁下一张地图", `准备进入第 ${this.currentMap + 2} 张地图`);
                document.getElementById("modal-action").textContent = "下一关";
            }
        }
    }

    handleModal() {
        const final = this.currentMap === this.maps.length - 1 && this.treasures >= 3;
        document.getElementById("result-modal").classList.remove("show");
        if (final) {
            this.resetGame();
        } else {
            this.currentMap++;
            this.treasures = 0;
            this.buildMap();
            this.showToast(`进入第 ${this.currentMap + 1} 张地图`, "success");
        }
    }

    resetGame() {
        this.resetState();
        this.showToast("新的冒险开始啦！", "info");
    }

    render() {
        const grid = document.getElementById("grid");
        const cfg = this.maps[this.currentMap];
        grid.innerHTML = "";
        grid.style.gridTemplateColumns = `repeat(${cfg.width}, 68px)`;

        for (let y = 0; y < cfg.height; y++) {
            for (let x = 0; x < cfg.width; x++) {
                const div = document.createElement("div");
                div.className = "cell";
                div.dataset.x = x;
                div.dataset.y = y;

                const item = this.grid[y][x];
                
                // 渲染优先级：
                // 1. 障碍物且已清理（显示虚线障碍物）
                // 2. 障碍物且未清理（显示实心障碍物）
                // 3. 已揭示（显示物品）
                // 4. 未揭示（空白/盖住）

                if (item.type === "obstacle" && !item.cleared) {
                     div.classList.add("obstacle");
                     div.textContent = "🪨";
                } else if (item.type === "obstacle" && item.cleared && !this.revealed[y][x]) {
                     div.classList.add("obstacle", "cleared");
                     div.textContent = "🪨";
                } else if (this.revealed[y][x]) {
                    div.classList.add("revealed");
                    div.textContent = item.icon;
                } else {
                    // 盖住状态
                    div.textContent = "⬜"; // 或者空字符串，这里用icon统一
                }

                div.onclick = () => this.selectCell(x, y);
                grid.appendChild(div);
            }
        }
    }

    updateUI() {
        document.getElementById("map-progress").textContent = `${this.currentMap + 1} / ${this.maps.length}`;
        document.getElementById("token-count").textContent = this.tokens;
        document.getElementById("treasure-count").textContent = `${this.treasures} / 3`;
        document.getElementById("coin-count").textContent = this.coins;
        
        document.getElementById("radar-count").textContent = this.inventory.radar;
        document.getElementById("bomb-count").textContent = this.inventory.bomb;
        document.getElementById("shovel-count").textContent = this.inventory.shovel;
        document.getElementById("rocket-count").textContent = this.inventory.rocket;
    }

    showToast(text, type = "info") {
        const toast = document.getElementById("toast");
        toast.textContent = text;
        toast.className = `message ${type}`;
        toast.style.display = "block";
        
        if (this.toastTimer) clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => (toast.style.display = "none"), 2600);
    }

    showModal(title, text) {
        document.getElementById("modal-title").textContent = title;
        document.getElementById("modal-text").textContent = text;
        document.getElementById("result-modal").classList.add("show");
    }
}

const game = new TreasureGame();

