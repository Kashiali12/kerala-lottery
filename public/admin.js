
const $ = id => document.getElementById(id);

let results = [];
let members = [];

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong');
  }

  return data;
}

async function start() {
  try {
    const status = await api('/api/admin/status');

    if (status.loggedIn) {
      showDashboard();
    }
  } catch (error) {
    console.log(error);
  }
}

function showDashboard() {
  $('loginBox').hidden = true;
  $('dashboard').hidden = false;
  loadAdminData();
}

$('loginForm').addEventListener('submit', async event => {
  event.preventDefault();

  try {
    await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({
        password: $('password').value
      })
    });

    $('password').value = '';
    showDashboard();

  } catch (error) {
    $('loginMessage').textContent = error.message;
  }
});

$('logout').onclick = async () => {
  await api('/api/logout', {
    method: 'POST'
  });

  location.reload();
};

async function loadAdminData() {
  const data = await api('/api/site');

  $('title').value = data.siteTitle;
  $('logoText').value = data.logoText;
  $('whatsapp').value = data.whatsapp;
  $('notice').value = data.notice;

  results = data.results || [];
  members = data.members || [];

  renderResults();
  renderMembers();
}

$('siteForm').addEventListener('submit', async event => {
  event.preventDefault();

  try {
    await api('/api/admin/site', {
      method: 'PUT',
      body: JSON.stringify({
        siteTitle: $('title').value,
        logoText: $('logoText').value,
        whatsapp: $('whatsapp').value,
        notice: $('notice').value
      })
    });

    $('siteMessage').textContent = 'Settings saved.';

  } catch (error) {
    $('siteMessage').textContent = error.message;
  }
});

function renderResults() {
  const root = $('resultEditor');
  root.innerHTML = '';

  results.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'editor-row';

    const title = document.createElement('input');
    title.placeholder = 'Draw / Heading';
    title.value = item.draw;

    const date = document.createElement('input');
    date.placeholder = 'Date';
    date.value = item.date;

    const details = document.createElement('input');
    details.placeholder = 'Details';
    details.value = item.details;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.textContent = 'Remove';

    title.oninput = () => item.draw = title.value;
    date.oninput = () => item.date = date.value;
    details.oninput = () => item.details = details.value;

    remove.onclick = () => {
      results.splice(index, 1);
      renderResults();
    };

    row.append(title, date, details, remove);
    root.append(row);
  });
}

$('addResult').onclick = () => {
  results.push({
    draw: '',
    date: '',
    details: '',
    source: ''
  });

  renderResults();
};

$('saveResults').onclick = async () => {
  try {
    await api('/api/admin/results', {
      method: 'PUT',
      body: JSON.stringify({ results })
    });

    $('resultMessage').textContent = 'Results saved.';

  } catch (error) {
    $('resultMessage').textContent = error.message;
  }
};

function renderMembers() {
  const root = $('memberEditor');
  root.innerHTML = '';

  members.forEach((member, index) => {
    const row = document.createElement('div');
    row.className = 'member-row';

    const name = document.createElement('input');
    name.placeholder = 'Member name';
    name.value = member.name;

    const status = document.createElement('select');

    status.innerHTML = `
      <option value="pending">Pending</option>
      <option value="verified">Verified</option>
    `;

    status.value = member.status;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.textContent = 'Remove';

    name.oninput = () => member.name = name.value;
    status.onchange = () => member.status = status.value;

    remove.onclick = () => {
      members.splice(index, 1);
      renderMembers();
    };

    row.append(name, status, remove);
    root.append(row);
  });
}

$('addMember').onclick = () => {
  members.push({
    name: '',
    status: 'pending'
  });

  renderMembers();
};

$('saveMembers').onclick = async () => {
  try {
    await api('/api/admin/members', {
      method: 'PUT',
      body: JSON.stringify({ members })
    });

    $('memberMessage').textContent = 'Members saved.';

  } catch (error) {
    $('memberMessage').textContent = error.message;
  }
};

start();
