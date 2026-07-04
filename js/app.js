class OzonoGuardians2D {
    constructor() {
        this.canvas = document.getElementById("gameCanvas");
        this.ctx = this.canvas.getContext("2d");

        this.BASE_EMISSION = 135;
        this.TREE_ABSORPTION = 15;
        this.TREE_COST = 50;

        this.loadState();

        this.player = {
            x: this.canvas.width / 2,
            y: this.canvas.height / 2,
            size: 16,
            speed: 5
        };

        this.keys = {};
        this.barrels = []; // Ahora son barriles
        
        // Estado inicial
        this.gameState = "MENU"; 
        this.lastEnvironmentTick = Date.now();

        this.initDOM();
        this.initEvents();

        requestAnimationFrame((t) => this.loop(t));
    }

    loadState() {
        this.co2 = parseFloat(localStorage.getItem("og2d_co2")) || 1200;
        this.ozone = parseInt(localStorage.getItem("og2d_ozone")) || 15; // Inicia en 15%
        this.ecoPoints = parseInt(localStorage.getItem("og2d_eco")) || 100;
        this.trees = JSON.parse(localStorage.getItem("og2d_trees_coords")) || [];
    }

    saveState() {
        if(this.gameState !== "PLAYING") return;
        localStorage.setItem("og2d_co2", this.co2);
        localStorage.setItem("og2d_ozone", this.ozone);
        localStorage.setItem("og2d_eco", this.ecoPoints);
        localStorage.setItem("og2d_trees_coords", JSON.stringify(this.trees));
    }

    initDOM() {
        this.co2Text = document.getElementById("co2-val");
        this.ozoneText = document.getElementById("ozone-val");
        this.ozoneBar = document.getElementById("ozone-bar");
        this.ecoText = document.getElementById("eco-val");
        this.startMenu = document.getElementById("start-menu");
        this.gameOverScreen = document.getElementById("game-over-screen");
    }

    initEvents() {
        window.addEventListener("keydown", (e) => this.keys[e.key] = true);
        window.addEventListener("keyup", (e) => this.keys[e.key] = false);

        document.getElementById("btn-plant").addEventListener("click", () => this.plantTree());
        document.getElementById("btn-reset").addEventListener("click", () => this.resetGame());
        
        // Botones del menú
        document.getElementById("btn-start").addEventListener("click", () => this.startGame());
        document.getElementById("btn-close").addEventListener("click", () => {
            document.body.innerHTML = "<h1 style='color:white; text-align:center; margin-top:20%; font-family:Orbitron;'>JUEGO CERRADO. GRACIAS POR JUGAR.</h1>";
        });
        document.getElementById("btn-restart-go").addEventListener("click", () => this.resetGame());
    }

    resetGame() {
        localStorage.clear();
        location.reload();
    }

    startGame() {
        this.startMenu.classList.add("hidden");
        this.gameState = "PLAYING";
        this.lastEnvironmentTick = Date.now();
        this.updateUI();
    }

    plantTree() {
        if (this.gameState !== "PLAYING") return;
        if (this.ecoPoints >= this.TREE_COST) {
            const minDistance = 35; 
            let demasiadoCerca = this.trees.some(tree => 
                this.getDistance(this.player.x, this.player.y, tree.x, tree.y) < minDistance
            );

            if (demasiadoCerca) {
                alert("Muy cerca de otro árbol. Busca un área vacía.");
                return;
            }

            this.ecoPoints -= this.TREE_COST;
            this.trees.push({ x: this.player.x, y: this.player.y });
            this.saveState();
            this.updateUI();
        } else {
            alert("No tienes suficientes EcoPoints.");
        }
    }

    getDistance(x1, y1, x2, y2) {
        return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    }

    loop() {
        if (this.gameState === "PLAYING") {
            this.updatePhysics();
            if (Date.now() - this.lastEnvironmentTick >= 1000) {
                this.updateEnvironment();
                this.lastEnvironmentTick = Date.now();
            }
        }
        this.render();
        requestAnimationFrame(() => this.loop());
    }

    updatePhysics() {
        if (this.keys["w"] || this.keys["ArrowUp"]) this.player.y = Math.max(this.player.size, this.player.y - this.player.speed);
        if (this.keys["s"] || this.keys["ArrowDown"]) this.player.y = Math.min(this.canvas.height - this.player.size, this.player.y + this.player.speed);
        if (this.keys["a"] || this.keys["ArrowLeft"]) this.player.x = Math.max(this.player.size, this.player.x - this.player.speed);
        if (this.keys["d"] || this.keys["ArrowRight"]) this.player.x = Math.min(this.canvas.width - this.player.size, this.player.x + this.player.speed);
    
        // Limpiar Barriles
        if (this.keys[" "]) {
            let initialCount = this.barrels.length;
            this.barrels = this.barrels.filter(barrel => 
                this.getDistance(this.player.x, this.player.y, barrel.x, barrel.y) > 40
            );
            
            let cleared = initialCount - this.barrels.length;
            if (cleared > 0) {
                // Recuperamos ozono al destruir barriles!
                this.ozone = Math.min(100, this.ozone + (cleared * 3)); 
                this.ecoPoints += (cleared * 15);
                this.updateUI();
            }
        }
    }

    updateEnvironment() {
        let totalMitigation = this.trees.length * this.TREE_ABSORPTION;
        let co2Neto = this.BASE_EMISSION - totalMitigation;
        this.co2 = Math.max(0, this.co2 + co2Neto);

        // Spawn de barriles industriales (30% de probabilidad por segundo)
        if (Math.random() < 0.3) {
            this.barrels.push({
                x: Math.random() * (this.canvas.width - 40) + 20,
                y: Math.random() * (this.canvas.height - 40) + 20
            });
        }

        // Degradación constante y amenazante del ozono (condición 6)
        // Pierdes 1% por segundo automáticamente, obligando al jugador a actuar
        this.ozone = Math.max(0, this.ozone - 1); 

        if (this.trees.length > 0) {
            this.ecoPoints += this.trees.length * 2;
        }

        // Verificar GAME OVER
        if (this.ozone <= 0) {
            this.gameState = "GAME_OVER";
            this.gameOverScreen.classList.remove("hidden");
            localStorage.clear();
        }
        
        this.saveState();
        this.updateUI();
    }

    render() {
        // --- DINÁMICA VISUAL DEL AMBIENTE (Condiciones 3 y 4) ---
        // Máximo impacto visual a los 15 árboles
        let lifeRatio = Math.min(this.trees.length / 15, 1); 
        
        // Interpolar colores de gris apagado (contaminado) a verde vibrante (limpio)
        let r = Math.floor(60 + (lifeRatio * (34 - 60)));
        let g = Math.floor(50 + (lifeRatio * (197 - 50)));
        let b = Math.floor(40 + (lifeRatio * (94 - 40)));
        
        this.ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Dibujar niebla/smog industrial si hay mucho CO2
        if (this.co2 > 500) {
            let smogAlpha = Math.min(0.7, (this.co2 - 500) / 1500);
            this.ctx.fillStyle = `rgba(20, 20, 20, ${smogAlpha})`;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // Dibujar Árboles
        this.ctx.font = "24px Arial";
        this.trees.forEach(tree => {
            this.ctx.fillText("🌳", tree.x - 12, tree.y + 10);
        });

        // Dibujar Barriles de Petróleo
        this.ctx.font = "20px Arial";
        this.barrels.forEach(barrel => {
            this.ctx.fillText("🛢️", barrel.x - 10, barrel.y + 10);
        });

        // Dibujar Jugador
        this.ctx.fillStyle = "#38bdf8";
        this.ctx.beginPath();
        this.ctx.arc(this.player.x, this.player.y, this.player.size, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Borde del jugador brillando si está vivo
        this.ctx.strokeStyle = "#fff";
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
    }

    updateUI() {
        this.co2Text.innerText = Math.round(this.co2);
        this.ozoneText.innerText = this.ozone;
        this.ecoText.innerText = this.ecoPoints;
        
        this.ozoneBar.style.width = `${this.ozone}%`;
        if (this.ozone < 20) {
            this.ozoneBar.style.backgroundColor = "#ef4444"; // Rojo alarma
            this.ozoneBar.style.boxShadow = "0 0 15px #ef4444";
        } else if (this.ozone < 50) {
            this.ozoneBar.style.backgroundColor = "#eab308"; // Amarillo
            this.ozoneBar.style.boxShadow = "0 0 10px #eab308";
        } else {
            this.ozoneBar.style.backgroundColor = "#38bdf8"; // Azul
            this.ozoneBar.style.boxShadow = "0 0 10px #38bdf8";
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.gameEngine = new OzonoGuardians2D();
});