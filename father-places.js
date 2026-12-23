export const CORNERS = [
  { id: 1, n: 'Living room, front corner at the far end', p: [.32, -.32], y: 0, how: 'the corner, at the floor' },
  { id: 2, n: 'Living room, back corner at the far end', p: [.32, -4.67], y: 0, how: 'the corner, at the floor' },
  { id: 3, n: 'Kitchen, front corner by the bedroom wall', p: [9.04, -.32], y: 0, how: 'the corner, at the floor' },
  { id: 4, n: 'Outside, front corner on the pool side', p: [0, 0], y: -.03, how: 'the outside corner, at the ground' },
  { id: 5, n: 'Outside, front corner on the gate side', p: [18.32, 0], y: -.03, how: 'the outside corner, at the ground' },
  { id: 6, n: 'Outside, back corner on the gate side', p: [18.32, -8.19], y: -.03, how: 'the outside corner, at the ground' },
];
const P = Math.PI;       // yaw: 0 looks to -z (the back), PI/2 to -x (the pool), PI to +z (the front), -PI/2 to +x
export const PLACES = [
  { n: 'Living room', x: 5.6, z: -2.6, yaw: P / 2 }, { n: 'Change the chair', x: 2.7, z: -2.9, yaw: 2.03, pitch: -.3 }, { n: 'Kitchen', x: 5.7, z: -4.2, yaw: -P / 2 - .3 }, { n: 'Front terrace', x: 7.4, z: 2.2, yaw: P / 2 - .5 },
  { n: 'Pool', x: -13.2, z: .2, yaw: P / 2 }, { n: 'View from the pool', x: -13.2, z: 1.6, yaw: -P / 2 }, { n: 'Carport', x: -2.2, z: -6.4, yaw: -P / 2 }, { n: 'Front of the house', x: 9.2, z: 6.4, yaw: 0 }, { n: 'Bedroom', x: 10.6, z: -1.2, yaw: 0 }, { n: 'Sofa', x: 1.5, z: -.9, yaw: -P / 4 }];
export const area = (x, z, was) => { const m = was === 'in' ? .3 : 0; return x > 0 - m && x < 18.3 + m && z < m && z > -8.2 - m && !(x < 5.2 - m && z < -5 - m) ? 'in' : x < (was === 'pool' ? -7 : -8) ? 'pool' : 'front'; };
