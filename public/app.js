
async function loadSite() {
  const response = await fetch('/api/site');
  const data = await response.json();

  document.title = data.siteTitle;
  document.getElementById('siteTitle').textContent = data.siteTitle;
  document.getElementById('heroTitle').textContent = data.siteTitle;
  document.getElementById('logo').textContent = data.logoText;
  document.getElementById('notice').textContent = data.notice;

  const results = document.getElementById('resultsList');
  results.innerHTML = '';

  if (!data.results.length) {
    results.textContent = 'No verified results published yet.';
  }

  data.results.forEach(item => {
    const card = document.createElement('article');
    card.className = 'item';

    const title = document.createElement('h3');
    title.textContent = item.draw;

    const date = document.createElement('p');
    date.textContent = item.date;

    const details = document.createElement('p');
    details.textContent = item.details;

    const source = document.createElement('p');
    source.className = 'small';
    source.textContent = item.source
      ? 'Source: ' + item.source
      : '';

    card.append(title, date, details, source);
    results.append(card);
  });

  const members = document.getElementById('membersList');
  members.innerHTML = '';

  if (!data.members.length) {
    members.textContent = 'No members added yet.';
  }

  data.members.forEach(member => {
    const card = document.createElement('div');
    card.className = 'member';

    const name = document.createElement('b');
    name.textContent = member.name;

    const status = document.createElement('span');
    status.className =
      member.status === 'verified' ? 'verified' : 'pending';

    status.textContent =
      member.status === 'verified'
        ? '✓ Verified'
        : 'Pending';

    card.append(name, status);
    members.append(card);
  });

  if (data.whatsapp) {
    const link = document.getElementById('waLink');
    link.href = 'https://wa.me/' +
      data.whatsapp.replace(/\D/g, '');
    link.hidden = false;
  }
}

loadSite().catch(error => {
  console.error('Website information could not load:', error);
});
