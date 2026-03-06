export function initMobileControls() {

  const isMobile =
    /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(navigator.userAgent);

  if (!isMobile) return;

  // movement state
  window.mobileInput = {
    moveX: 0,
    moveY: 0,
    jump: false
  };

  // joystick base
  const joystick = document.createElement("div");
  joystick.style.position = "fixed";
  joystick.style.bottom = "80px";
  joystick.style.left = "60px";
  joystick.style.width = "120px";
  joystick.style.height = "120px";
  joystick.style.borderRadius = "50%";
  joystick.style.background = "rgba(255,255,255,0.05)";
  joystick.style.touchAction = "none";

  // joystick knob
  const knob = document.createElement("div");
  knob.style.width = "60px";
  knob.style.height = "60px";
  knob.style.borderRadius = "50%";
  knob.style.background = "rgba(255,255,255,0.25)";
  knob.style.position = "absolute";
  knob.style.left = "30px";
  knob.style.top = "30px";

  joystick.appendChild(knob);
  document.body.appendChild(joystick);

  let active = false;

  joystick.addEventListener("touchstart", () => {
    active = true;
  });

  joystick.addEventListener("touchend", () => {
    active = false;
    knob.style.left = "30px";
    knob.style.top = "30px";
    window.mobileInput.moveX = 0;
    window.mobileInput.moveY = 0;
  });

  joystick.addEventListener("touchmove", (e) => {
    if (!active) return;

    const rect = joystick.getBoundingClientRect();
    const touch = e.touches[0];

    const x = touch.clientX - rect.left - 60;
    const y = touch.clientY - rect.top - 60;

    const max = 40;

    const clampedX = Math.max(-max, Math.min(max, x));
    const clampedY = Math.max(-max, Math.min(max, y));

    knob.style.left = 30 + clampedX + "px";
    knob.style.top = 30 + clampedY + "px";

    window.mobileInput.moveX = clampedX / max;
    window.mobileInput.moveY = clampedY / max;
  });

  // jump button
  const jump = document.createElement("button");
  jump.innerText = "JUMP";

  jump.style.position = "fixed";
  jump.style.bottom = "100px";
  jump.style.right = "60px";
  jump.style.width = "90px";
  jump.style.height = "90px";
  jump.style.borderRadius = "50%";
  jump.style.border = "none";
  jump.style.background = "rgba(255,255,255,0.2)";
  jump.style.color = "white";
  jump.style.fontSize = "16px";

  jump.addEventListener("touchstart", () => {
    window.mobileInput.jump = true;
  });

  jump.addEventListener("touchend", () => {
    window.mobileInput.jump = false;
  });

  document.body.appendChild(jump);
}