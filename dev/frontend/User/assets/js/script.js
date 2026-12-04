document.addEventListener("DOMContentLoaded", () => {

    /* ================= NAVBAR ================= */
    const navbar = document.getElementById("navbar");
    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");
    const links = document.querySelectorAll(".nav-links a");

    window.addEventListener("scroll", () => {
        if (window.scrollY > 30) {
            navbar.classList.add("scrolled");
        } else {
            navbar.classList.remove("scrolled");
        }
    });


    /* ================= MOBILE MENU ================= */
    if (menuToggle && navLinks) {
        menuToggle.addEventListener("click", () => {
            navLinks.classList.toggle("open");
            menuToggle.setAttribute(
                "aria-expanded",
                navLinks.classList.contains("open") ? "true" : "false"
            );
        });

        links.forEach(link => {
            link.addEventListener("click", () => {
                navLinks.classList.remove("open");
                menuToggle.setAttribute("aria-expanded", "false");
            });
        });
    }


    /* ================= ACTIVE NAV LINK ================= */
    const sections = document.querySelectorAll("main section[id]");

    function updateActiveLink() {
        // Si on n'est pas sur la page d'accueil, on ne fait rien.
        if (sections.length === 0) return; 

        let current = "home";

        sections.forEach(section => {
            const sectionTop = section.offsetTop - 160;
            if (window.scrollY >= sectionTop) {
                current = section.getAttribute("id");
            }
        });

        links.forEach(link => {
            link.classList.remove("active");
            const href = link.getAttribute("href");
            
            // 1. Check if it's the "home" section and the link is just "index.html"
            const isHomeLink = (current === "home") && 
                               (href === "index.html" || href === "./index.html" || href === "/" || href === "#home");

            // 2. Check standard hash matches (e.g., "index.html#museum" or "#museum")
            const isStandardMatch = (href === `#${current}` || href === `index.html#${current}` || href === `./index.html#${current}`);
            
            if (isHomeLink || isStandardMatch) {
                link.classList.add("active");
            }
        });
    }

    // On n'ajoute l'écouteur que si on est sur une page avec des sections
    if (sections.length > 0) {
        window.addEventListener("scroll", updateActiveLink);
        updateActiveLink();
    }


    /* ================= SCROLL REVEAL ================= */
    const revealElements = document.querySelectorAll(".reveal");

    if ("IntersectionObserver" in window) {
        const revealObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        revealObserver.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        revealElements.forEach(el => revealObserver.observe(el));
    } else {
        revealElements.forEach(el => el.classList.add("visible"));
    }


    /* ================= NEWS SLIDER ================= */
    const slider = document.getElementById("newsSlider");
    const cards = document.querySelectorAll(".news-card");
    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");
    const dotsContainer = document.getElementById("sliderDots");

    let currentSlide = 0;

    function getVisibleCards() {
        if (window.innerWidth <= 600) return 1;
        if (window.innerWidth <= 1100) return 2;
        return 4;
    }

    function getMaxSlide() {
        return Math.max(0, cards.length - getVisibleCards());
    }

    function createDots() {
        if (!dotsContainer) return;
        dotsContainer.innerHTML = "";
        const totalDots = getMaxSlide() + 1;

        for (let i = 0; i < totalDots; i++) {
            const dot = document.createElement("button");
            dot.type = "button";
            dot.setAttribute("aria-label", `Aller à la diapositive ${i + 1}`);
            if (i === currentSlide) dot.classList.add("active");

            dot.addEventListener("click", () => {
                currentSlide = i;
                updateSlider();
            });

            dotsContainer.appendChild(dot);
        }
    }

    function updateSlider() {
        if (!slider || cards.length === 0) return;

        const maxSlide = getMaxSlide();
        if (currentSlide > maxSlide) currentSlide = maxSlide;

        if (window.innerWidth <= 600) {
            const cardWidth = cards[0].getBoundingClientRect().width;
            const gap = 15;
            slider.style.transform = `translateX(-${currentSlide * (cardWidth + gap)}px)`;
        } else if (window.innerWidth <= 1100) {
            const cardWidth = cards[0].getBoundingClientRect().width;
            const gap = 22;
            slider.style.transform = `translateX(-${currentSlide * (cardWidth + gap)}px)`;
        } else {
            slider.style.transform = "translateX(0)";
        }

        const dots = dotsContainer ? dotsContainer.querySelectorAll("button") : [];
        dots.forEach((dot, index) => {
            dot.classList.toggle("active", index === currentSlide);
        });
    }

    if (prevBtn) {
        prevBtn.addEventListener("click", () => {
            currentSlide--;
            if (currentSlide < 0) currentSlide = getMaxSlide();
            updateSlider();
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener("click", () => {
            currentSlide++;
            if (currentSlide > getMaxSlide()) currentSlide = 0;
            updateSlider();
        });
    }

    window.addEventListener("resize", () => {
        createDots();
        updateSlider();
    });

    createDots();
    updateSlider();


    /* ================= SMOOTH SCROLL ================= */
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener("click", event => {
            const targetId = anchor.getAttribute("href");
            if (targetId === "#") { event.preventDefault(); return; }

            const target = document.querySelector(targetId);
            if (target) {
                event.preventDefault();
                const offset = 78;
                const position = target.getBoundingClientRect().top + window.scrollY - offset;
                window.scrollTo({ top: position, behavior: "smooth" });
            }
        });
    });

});