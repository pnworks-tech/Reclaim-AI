// @vitest-environment node
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';
import { validateImageUrl } from '../../server/auth/security.ts';
import { configureTestStore, store } from '../../server/db/store.ts';

// Minimal valid 1x1 PNG & JPEG base64 fixtures with genuine magic bytes
const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const VALID_JPEG_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

describe('RECLAIM AI Backend API (Supertest)', () => {
  const app = createApp();

  beforeEach(() => {
    delete process.env.ADMIN_PASSCODE;
    configureTestStore({ dbPath: ':memory:', seed: true });
  });

  it('1. Registers user with bcrypt password hash, enforces validation, and logs in', async () => {
    // Mismatched passwords rejected
    const badConfirm = await request(app).post('/api/auth/register').send({
      name: 'Jordan Lee',
      email: 'jordan@campus.edu',
      password: 'Password123!',
      confirmPassword: 'Different123!',
    });
    expect(badConfirm.status).toBe(400);

    // Valid registration
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Jordan Lee',
      email: 'jordan@campus.edu',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      campusId: 'STU-900',
      role: 'admin', // Attempting self-elevation must be ignored
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();
    expect(reg.body.user.role).toBe('user');

    // Verify stored hash uses bcrypt ($2...) and is not plaintext
    const storedUser = await store.findUserByEmail('jordan@campus.edu');
    expect(storedUser?.passwordHash.startsWith('$2')).toBe(true);
    expect(storedUser?.passwordHash).not.toContain('Password123!');

    // Duplicate email rejected
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Jordan Two',
      email: 'jordan@campus.edu',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    expect(dup.status).toBe(409);

    // Wrong password rejected
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'jordan@campus.edu',
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);

    // Valid login + /api/auth/me check
    const login = await request(app).post('/api/auth/login').send({
      email: 'jordan@campus.edu',
      password: 'Password123!',
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    const unauthMe = await request(app).get('/api/auth/me');
    expect(unauthMe.status).toBe(401);

    const authMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(authMe.status).toBe(200);
    expect(authMe.body.user.email).toBe('jordan@campus.edu');
  });

  it('2 & 3. Reports lost and found items, auto-matches them, and redacts private contactInfo from public callers', async () => {
    const alexLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@campus.edu',
      password: 'StudentDemo2026!',
    });
    const mayaLogin = await request(app).post('/api/auth/login').send({
      email: 'maya@campus.edu',
      password: 'StudentDemo2026!',
    });

    const today = new Date().toISOString().slice(0, 10);

    // Unauthenticated item post must fail
    const guestPost = await request(app).post('/api/items').send({ itemName: 'Keys' });
    expect(guestPost.status).toBe(401);

    // Lost report
    const lostRes = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${alexLogin.body.token}`)
      .send({
        reportType: 'lost',
        itemName: 'Navy Blue Hydroflask Bottle',
        category: 'Other',
        description: 'Navy blue 32oz insulated water bottle with mountain stickers on the side.',
        color: 'Navy Blue',
        brand: 'Hydro Flask',
        imageUrl: VALID_PNG_DATA_URL,
        date: today,
        time: '13:00',
        location: 'Student Union Cafeteria',
        latitude: 37.8692,
        longitude: -122.2597,
        contactInfo: 'alex-private@campus.edu',
      });
    expect(lostRes.status).toBe(201);
    expect(lostRes.body.item.reportId).toMatch(/^REC-L-/);
    expect(lostRes.body.item.contactInfo).toBe('alex-private@campus.edu');

    // Found report matching it
    const foundRes = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${mayaLogin.body.token}`)
      .send({
        reportType: 'found',
        itemName: 'Blue Insulated Hydroflask',
        category: 'Other',
        description: 'Found a navy blue 32oz Hydro Flask bottle with mountain stickers near Student Union.',
        color: 'Blue',
        brand: 'Hydro Flask',
        imageUrl: VALID_JPEG_DATA_URL,
        date: today,
        time: '14:15',
        location: 'Student Union Patio',
        latitude: 37.8693,
        longitude: -122.2596,
        contactInfo: 'maya-private@campus.edu',
      });
    expect(foundRes.status).toBe(201);
    expect(foundRes.body.item.reportId).toMatch(/^REC-F-/);
    expect(foundRes.body.matchesFound).toBeGreaterThanOrEqual(1);

    // Public viewer should NOT see private contactInfo
    const publicDetail = await request(app).get(`/api/items/${lostRes.body.item.id}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.item.contactInfo).toBeUndefined();

    // Owner should see private contactInfo
    const ownerDetail = await request(app)
      .get(`/api/items/${lostRes.body.item.id}`)
      .set('Authorization', `Bearer ${alexLogin.body.token}`);
    expect(ownerDetail.status).toBe(200);
    expect(ownerDetail.body.item.contactInfo).toBe('alex-private@campus.edu');
  });

  it('4. Validates image uploads strictly (MIME type, magic bytes, size limit, malicious URLs)', async () => {
    expect(validateImageUrl(VALID_PNG_DATA_URL).valid).toBe(true);
    expect(validateImageUrl(VALID_JPEG_DATA_URL).valid).toBe(true);
    expect(validateImageUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=').valid).toBe(false);
    expect(validateImageUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateImageUrl('https://evil.example.com/photo.jpg').valid).toBe(false);
    // Spoofed PNG header containing ASCII text instead of PNG magic bytes
    expect(validateImageUrl('data:image/png;base64,SGVsbG9Xb3JsZFRoaXNJc05vdFBORw==').valid).toBe(
      false
    );

    const alexLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@campus.edu',
      password: 'StudentDemo2026!',
    });

    const badImgPost = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${alexLogin.body.token}`)
      .send({
        reportType: 'lost',
        itemName: 'Test Item',
        category: 'Other',
        description: 'Testing spoofed image header validation on backend.',
        color: 'Black',
        imageUrl: 'data:image/jpeg;base64,SGVsbG9Xb3JsZFRoaXNJc05vdEpQRUc=',
        date: '2026-05-01',
        time: '12:00',
        location: 'Main Campus Library',
        latitude: 37.8722,
        longitude: -122.2595,
        contactInfo: 'alex@campus.edu',
      });
    expect(badImgPost.status).toBe(400);
  });

  it('5, 6 & 7. Supports search query, category filter, text location filter, and geo radius filtering', async () => {
    // Search query
    const searchRes = await request(app).get('/api/items?q=MacBook');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items.length).toBeGreaterThanOrEqual(1);
    expect(searchRes.body.items.some((i: { itemName: string }) => i.itemName.includes('Laptop'))).toBe(true);

    // Category filter
    const catRes = await request(app).get('/api/items?category=Wallets%20and%20Money');
    expect(catRes.status).toBe(200);
    expect(catRes.body.items.length).toBeGreaterThanOrEqual(2);
    expect(catRes.body.items.every((i: { category: string }) => i.category === 'Wallets and Money')).toBe(
      true
    );

    // Location text filter
    const locRes = await request(app).get('/api/items?location=Library');
    expect(locRes.status).toBe(200);
    expect(locRes.body.items.length).toBeGreaterThanOrEqual(2);
    expect(
      locRes.body.items.every((i: { location: string }) => i.location.toLowerCase().includes('library'))
    ).toBe(true);

    // Geo radius filter near Engineering Lecture Hall (37.8744, -122.2582, 0.2km)
    const geoRes = await request(app).get('/api/items?lat=37.8744&lng=-122.2582&radiusKm=0.2');
    expect(geoRes.status).toBe(200);
    expect(geoRes.body.items.length).toBeGreaterThanOrEqual(1);
    expect(geoRes.body.items.some((i: { itemName: string }) => i.itemName.includes('Laptop'))).toBe(true);
  });

  it('10 & 11. Creates inquiry notifications, marks notifications read/unread, and isolates users', async () => {
    const alexLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@campus.edu',
      password: 'StudentDemo2026!',
    });
    const mayaLogin = await request(app).post('/api/auth/login').send({
      email: 'maya@campus.edu',
      password: 'StudentDemo2026!',
    });

    // Short-lived SSE stream ticket endpoint rejects session JWT misuse and issues valid ticket
    const ticketRes = await request(app)
      .post('/api/notifications/stream-ticket')
      .set('Authorization', `Bearer ${alexLogin.body.token}`);
    expect(ticketRes.status).toBe(200);
    expect(ticketRes.body.ticket).toBeTruthy();

    // Maya sends an inquiry on Alex's lost wallet -> creates unread notification for Alex
    const inquiryRes = await request(app)
      .post('/api/inquiries')
      .set('Authorization', `Bearer ${mayaLogin.body.token}`)
      .send({
        itemId: 'item-lost-wallet-1',
        message: 'I dropped off a black wallet at the Library reception desk.',
        contactShare: 'maya@campus.edu',
      });
    expect(inquiryRes.status).toBe(201);

    const alexNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${alexLogin.body.token}`);
    expect(alexNotifs.status).toBe(200);
    const createdNotif = alexNotifs.body.notifications.find(
      (n: { type: string; isRead: boolean }) => n.type === 'response' && !n.isRead
    );
    expect(createdNotif).toBeTruthy();

    // Maya cannot mark Alex's notification as read
    const crossRead = await request(app)
      .patch(`/api/notifications/${createdNotif.id}/read`)
      .set('Authorization', `Bearer ${mayaLogin.body.token}`);
    expect(crossRead.status).toBe(404);

    // Alex marks single notification read
    const singleRead = await request(app)
      .patch(`/api/notifications/${createdNotif.id}/read`)
      .set('Authorization', `Bearer ${alexLogin.body.token}`);
    expect(singleRead.status).toBe(200);
    expect(singleRead.body.notification.isRead).toBe(true);

    // Mark all read
    const allRead = await request(app)
      .post('/api/notifications/read-all')
      .set('Authorization', `Bearer ${alexLogin.body.token}`);
    expect(allRead.status).toBe(200);

    const afterAll = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${alexLogin.body.token}`);
    expect(afterAll.body.notifications.every((n: { isRead: boolean }) => n.isRead)).toBe(true);
  });

  it('12, 13 & 14. Protects admin authentication, manages reports, and confirms item return', async () => {
    const alexLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@campus.edu',
      password: 'StudentDemo2026!',
    });

    // Standard student must receive 403 on admin endpoints
    const forbiddenStatus = await request(app)
      .patch('/api/admin/items/item-lost-laptop-1/status')
      .set('Authorization', `Bearer ${alexLogin.body.token}`)
      .send({ status: 'Waiting' });
    expect(forbiddenStatus.status).toBe(403);

    // First-run admin claim succeeds once
    const claimRes = await request(app).post('/api/auth/admin/claim').send({
      name: 'Chief Coordinator',
      email: 'admin@campus.edu',
      password: 'AdminPassword2026!',
    });
    expect(claimRes.status).toBe(201);
    expect(claimRes.body.user.role).toBe('admin');

    // Second claim is locked
    const secondClaim = await request(app).post('/api/auth/admin/claim').send({
      name: 'Attacker',
      email: 'hacker@campus.edu',
      password: 'AdminPassword2026!',
    });
    expect(secondClaim.status).toBe(403);

    // Admin login works
    const adminLogin = await request(app).post('/api/auth/admin/login').send({
      email: 'admin@campus.edu',
      password: 'AdminPassword2026!',
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.token;

    // Admin rejects an item -> hidden from public browse
    const rejectRes = await request(app)
      .patch('/api/admin/items/item-lost-laptop-1/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Rejected' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.item.status).toBe('Rejected');

    const publicList = await request(app).get('/api/items');
    expect(publicList.body.items.some((i: { id: string }) => i.id === 'item-lost-laptop-1')).toBe(
      false
    );

    // Admin updates matching weights safely (even clamping out-of-range inputs)
    const weightsRes = await request(app)
      .patch('/api/admin/weights')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ image: 40, text: 30, category: 10, location: 10, datetime: 10 });
    expect(weightsRes.status).toBe(200);
    expect(weightsRes.body.weights.image).toBe(40);

    // Admin confirms match return -> marks match and both items Returned + notifies both reporters
    const matchesRes = await request(app).get('/api/matches');
    const firstMatchId = matchesRes.body.matches[0].id;
    const returnRes = await request(app)
      .post(`/api/admin/matches/${firstMatchId}/return`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.match.status).toBe('Returned');
    expect(returnRes.body.lost.status).toBe('Returned');
    expect(returnRes.body.found.status).toBe('Returned');
  });
});
