export function buildScreen(ctx, { title, extraButtons = [] }) {
  const screen = document.createElement('div');
  screen.className = 'pd-screen';

  const heading = document.createElement('h1');
  heading.className = 'pd-screen-title';
  heading.textContent = title;

  const actions = document.createElement('div');
  actions.className = 'pd-actions';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'pd-btn';
  backBtn.textContent = 'Back';
  backBtn.addEventListener('click', () => {
    ctx.pulsar.back();
  });
  actions.appendChild(backBtn);

  // When Back returns to a sub-scene rather than Menu, also offer a direct Menu shortcut
  if (ctx.pulsar.previousName && ctx.pulsar.previousName !== ctx.pulsar.root) {
    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'pd-btn';
    menuBtn.textContent = 'Menu';
    menuBtn.addEventListener('click', () => {
      ctx.pulsar.home();
    });
    actions.appendChild(menuBtn);
  }

  for (const btnSpec of extraButtons) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pd-btn';
    btn.textContent = btnSpec.label;
    btn.addEventListener('click', () => {
      ctx.pulsar.goto(btnSpec.target);
    });
    actions.appendChild(btn);
  }

  screen.append(heading, actions);
  ctx.el.appendChild(screen);
}
