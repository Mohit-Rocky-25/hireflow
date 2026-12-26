import type { SkillCard } from '../schema';

export const djangoCard: SkillCard = {
  id: 'django',
  why: 'Django gives you login, admin and database work ready made, so small teams ship with it quickly.',
  proof: 'A site or API you built in Django, with the models and who uses it.',
  learnFirst: ['python', 'sql'],
  steps: [
    { learn: 'Models, views, templates and the admin', read: { title: 'Django tutorial', url: 'https://docs.djangoproject.com/en/stable/intro/tutorial01/' } },
    { learn: 'Forms, login and permissions', read: { title: 'Django tutorial', url: 'https://docs.djangoproject.com/en/stable/intro/tutorial01/' } },
    { learn: 'APIs with Django REST framework', read: { title: 'Django REST framework quickstart', url: 'https://www.django-rest-framework.org/tutorial/quickstart/' } },
    { learn: 'Queries: select_related and indexes' },
  ],
  easy: {
    title: 'College complaint box',
    make: 'A Django site where students raise complaints, staff change status, and each change is recorded.',
    done: 'Students see only their own complaints, and the history cannot be edited.',
  },
  harder: {
    title: 'API with fair limits',
    make: 'Add a REST API to a Django project with paging, filters and per-user limits, then load test it.',
    done: 'The README shows the slowest call before and after your query fix.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'django/django',
    url: 'https://github.com/django/django',
    start: 'Tickets marked easy pickings are meant for newcomers; documentation counts too.',
    later: true,
  },
  line: 'Built [site or API] in Django with [models, permissions, REST API] for [who], [result, only if measured]',
  evidence: ['The running site with a demo login.', 'Tests that check who may see what.'],
};
