document.addEventListener("DOMContentLoaded", function () {

    const wrapper = document.querySelector(".about-menu-wrapper");
    const menu = document.querySelector(".about-fixed-menu");

    if (!wrapper || !menu) {
        console.log("About menu not found");
        return;
    }


    /*
       Disable floating effect for:
       - Mobile
       - Tablet
       - Chrome mobile desktop mode
    */

    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
    const isSmallScreen = window.innerWidth <= 1200;


    if (isSmallScreen || isTouchDevice) {

        wrapper.style.opacity = "1";
        wrapper.style.visibility = "visible";
        wrapper.style.pointerEvents = "auto";

        menu.style.opacity = "1";
        menu.style.visibility = "visible";
        menu.style.filter = "none";

        return;
    }



    /*
       Real desktop only
    */

    window.addEventListener("scroll", function () {

        const scrollY = window.scrollY;

        let opacity = 1 - (scrollY / 250);

        if (opacity < 0) {
            opacity = 0;
        }


        menu.style.opacity = opacity;

        menu.style.filter =
            `blur(${(1 - opacity) * 8}px)`;


        if (opacity <= 0.05) {

            wrapper.style.pointerEvents = "none";
            wrapper.style.visibility = "hidden";

        } else {

            wrapper.style.pointerEvents = "auto";
            wrapper.style.visibility = "visible";

        }

    });

});