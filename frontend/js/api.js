// ElderCare API helper
const API = {
  base: '',

  async request(url, options = {}) {
    const opts = {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    };
    if (opts.body && typeof opts.body === 'object') {
      opts.body = JSON.stringify(opts.body);
    }
    const res = await fetch(this.base + url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }
    return data;
  },

  get(url) {
    return this.request(url);
  },

  post(url, body) {
    return this.request(url, { method: 'POST', body });
  },

  put(url, body) {
    return this.request(url, { method: 'PUT', body });
  }
};

// Auth helpers
async function getCurrentUser() {
  try {
    return await API.get('/api/auth/me');
  } catch {
    return null;
  }
}

async function requireLogin(role) {
  const user = await getCurrentUser();
  if (!user) {
    window.location.href = 'login.html';
    return null;
  }
  if (role && user.role !== role) {
    window.location.href = user.role === 'senior' ? 'senior-dashboard.html' : 'assistant-dashboard.html';
    return null;
  }
  return user;
}

function logout() {
  API.post('/api/auth/logout').finally(() => {
    window.location.href = 'index.html';
  });
}

// Status badge helper
function statusBadge(status) {
  const map = {
    'Pending': 'badge-pending',
    'Accepted': 'badge-accepted',
    'Rejected': 'badge-rejected',
    'On the way': 'badge-on-the-way',
    'Arrived': 'badge-arrived',
    'Service started': 'badge-service-started',
    'Service completed': 'badge-service-completed',
    'Paid': 'badge-paid'
  };
  const cls = map[status] || 'badge-pending';
  return `<span class="badge ${cls}">${status}</span>`;
}

function formatDate(d) {
  if (!d) return '';
  try {
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return d;
  }
}

function showAlert(containerId, message, type = 'error') {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `<div class="alert alert-${type}"><i class="fas fa-${type === 'success' ? 'check-circle' : type === 'info' ? 'info-circle' : 'exclamation-circle'}"></i> ${message}</div>`;
  setTimeout(() => { el.innerHTML = ''; }, 5000);
}

function starsHtml(rating) {
  const r = Math.round(rating || 0);
  let html = '';
  for (let i = 1; i <= 5; i++) {
    html += `<i class="fas fa-star" style="color:${i <= r ? '#f5a623' : '#ddd'}"></i>`;
  }
  return html;
}

/* ===== Bottom tab bar (phones) ===== */
(async function () {
  const user = await getCurrentUser();
  const home = user && user.role === 'assistant' ? 'assistant-dashboard.html' : 'senior-dashboard.html';
  let tabs;
  if (!user) {
    tabs = [['index.html', 'fa-house', 'Home'], ['login.html', 'fa-right-to-bracket', 'Login'], ['register.html', 'fa-user-plus', 'Register']];
  } else if (user.role === 'senior') {
    tabs = [[home, 'fa-house', 'Home'], ['services.html', 'fa-square-plus', 'Book'], ['profile.html', 'fa-user', 'Profile'], ['#logout', 'fa-right-from-bracket', 'Logout']];
  } else {
    tabs = [[home, 'fa-house', 'Home'], ['profile.html', 'fa-user', 'Profile'], ['#logout', 'fa-right-from-bracket', 'Logout']];
  }

  const page = location.pathname.split('/').pop() || 'index.html';
  const bar = document.createElement('nav');
  bar.className = 'tabbar';
  bar.setAttribute('aria-label', 'Main');
  bar.innerHTML = tabs.map(([href, icon, label]) =>
    `<a href="${href}"${href === page ? ' class="active" aria-current="page"' : ''}><i class="fas ${icon}"></i><span>${label}</span></a>`
  ).join('');

  const out = bar.querySelector('a[href="#logout"]');
  if (out) out.addEventListener('click', (e) => { e.preventDefault(); logout(); });

  document.body.appendChild(bar);
  document.body.classList.add('has-tabbar');
})();

/* ===== Browser tab icon ===== */
document.head.insertAdjacentHTML('beforeend', '<link rel="icon" type="image/svg+xml" href="logo.svg">');
