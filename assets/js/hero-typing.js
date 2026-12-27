const heading = document.getElementById("typing-text");

if (heading && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  // Keep the full heading available to screen readers during the animation.
  heading.setAttribute("aria-label", heading.textContent.trim().replace(/\s+/g, " "));

  let delay = 0;
  for (const line of heading.children) {
    const letters = Array.from(line.textContent, character => {
      const span = document.createElement("span");
      span.className = "smooth-char";
      span.textContent = character === " " ? "\u00a0" : character;
      span.style.animationDelay = delay + "ms";
      delay += 90;
      return span;
    });
    line.setAttribute("aria-hidden", "true");
    line.replaceChildren(...letters);
    delay += 800;
  }
}
