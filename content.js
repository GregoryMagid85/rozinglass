/*
  Everything Olga may want to change lives in this one file.
  (The future editing panel will edit this file for you.)
  Photos: put them in the "images" folder as name.jpg (large) and name-sm.jpg (small).
*/
window.RG = {
  phone: '+972-54-643-7772',
  whatsapp: '972546437772',
  email: ['rozinolga', 'gmail.com'],          /* joined by the page, so spam robots can't read it */
  instagram: 'https://www.instagram.com/olga_rozin/',
  facebook: 'https://www.facebook.com/olga.rozin.5',
  youtube: 'https://youtu.be/Et8KFwQmsZY',
  hours: 'Sunday to Thursday, 10:00 – 18:30',

  /* featured: true puts a piece in the carousel at the top of the gallery */
  gallery: [
    { title: 'Roger No.5', cat: 'sculpted', images: ['roger-no5', 'roger-no5-back'], featured: true },
    { title: 'Decanter with two cups', cat: 'blown', images: ['decanter-cups'], featured: true },
    { title: 'Nevalyashky', cat: 'sculpted', images: ['nevalyashky'], featured: true },
    { title: 'Teardrop vase', cat: 'blown', images: ['teardrop-vase'], featured: true },
    { title: 'Face', cat: 'sculpted', images: ['face', 'face-side', 'face-side2'], featured: true },
    { title: 'Platter and vase', cat: 'blown', images: ['platter-vase'], featured: true },
    { title: 'Green leaves', cat: 'sculpted', images: ['green-leaves'] },
    { title: 'Decanter with stopper', cat: 'blown', images: ['shell-decanter'] },
    { title: 'Bird', cat: 'sculpted', images: ['bird'], featured: true },
    { title: 'Spiked decanter', cat: 'blown', images: ['spiky-decanter'] },
    { title: 'Pickle', cat: 'sculpted', images: ['pickle'] },
    { title: 'Frosted vase', cat: 'blown', images: ['frosted-vase'] },
    { title: 'Skull', cat: 'sculpted', images: ['skull'] },
    { title: 'Goblets', cat: 'blown', images: ['goblets'] },
    { title: 'Red rose', cat: 'sculpted', images: ['red-rose'], featured: true },
    { title: 'Twisted cup', cat: 'blown', images: ['optic-cup'] },
    { title: 'Octopus', cat: 'sculpted', images: ['octopus'] },
    { title: 'Green rose', cat: 'sculpted', images: ['green-rose'] },
    { title: 'Frosted domes', cat: 'blown', images: ['frosted-domes'] },
    { title: 'Hand', cat: 'sculpted', images: ['hand'] },
    { title: 'Snifter', cat: 'blown', images: ['snifter'] }
  ],

  /*
    Shop. price = number in shekels (null = "Coming soon").
    paypal = PayPal payment link for this piece (optional).
  */
  products: [
    { id: 'p1', title: 'Coming soon', price: null, image: '', paypal: '' },
    { id: 'p2', title: 'Coming soon', price: null, image: '', paypal: '' },
    { id: 'p3', title: 'Coming soon', price: null, image: '', paypal: '' }
  ]
};
