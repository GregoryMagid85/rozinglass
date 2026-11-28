"""Writes .pages.yml (the admin panel layout) so the panel follows the site, section by section.
Run after adding a new text key or section:  python3 tools_make_panel.py"""
import json, glob, os
R = os.path.dirname(os.path.abspath(__file__)) + '/'
q = lambda s: json.dumps(s, ensure_ascii=False)
def trio(name, label, typ='string', ind='          '):
    o = ''
    for l, ln in [('en', 'English'), ('he', 'Hebrew'), ('ru', 'Russian')]:
        o += '%s- { name: %s, label: %s, type: %s%s }\n' % (ind + '  ', l, q(ln), typ, ', options: { format: html }' if typ == 'rich-text' else '')
    return '%s- name: %s\n%s  label: %s\n%s  type: object\n%s  fields:\n%s' % (ind, name, ind, q(label), ind, ind, o)
def texts_block(sec):
    d = json.load(open(R + 'content/sections/%s.json' % sec, encoding='utf8'))['texts']
    keys = [k for k in d if k not in ('scroll', 'drag')]
    typ = lambda k: 'text' if len(d[k] or '') > 70 else 'string'
    o = '      - name: texts\n        label: "Texts (English)"\n        description: "Write in English. Hebrew and Russian are translated automatically when you publish."\n        type: object\n        fields:\n'
    for k in keys:
        o += '          - { name: %s, label: %s, type: %s }\n' % (k, q((d[k] or k)[:70]), typ(k))
    o += '      - name: translations\n        label: "Hebrew and Russian (advanced: only to correct a translation)"\n        type: object\n        fields:\n'
    for l, ln in [('he', 'Hebrew'), ('ru', 'Russian')]:
        o += '          - name: %s\n            label: %s\n            type: object\n            fields:\n' % (l, ln)
        for k in keys:
            o += '              - { name: %s, label: %s, type: %s }\n' % (k, q((d[k] or k)[:70]), typ(k))
    return o
def section(sec, label, desc, extra='', show=True):
    o = '  - name: %s\n    label: %s\n    description: %s\n    type: file\n    path: content/sections/%s.json\n    format: json\n    fields:\n' % (sec, q(label), q(desc), sec)
    if show: o += '      - { name: show, label: "Show this section on the site", type: boolean }\n'
    return o + extra + texts_block(sec)
names = '''      - { name: title_en, label: "Name", description: "In English; Hebrew and Russian are translated when you publish.", type: string, required: true }
'''
def adv(*fields):
    o = '      - name: translations\n        label: "Hebrew and Russian (advanced: only to correct a translation)"\n        type: object\n        fields:\n'
    for name, label, typ in fields:
        for l, ln in [('he', 'Hebrew'), ('ru', 'Russian')]:
            o += '          - { name: %s_%s, label: "%s (%s)", type: %s%s }\n' % (name, l, label, ln, typ, ', options: { format: html }' if typ == 'rich-text' else '')
    return o
piece_fields = names + '''      - { name: category, label: Rubric, description: "Changing it moves the piece to that rubric when you publish.", type: select, options: { values: [ { value: blown, label: "Blown" }, { value: sculpted, label: "Hot sculpted" } ] } }
      - { name: images, label: Photos, description: "The first photo is the main one. Phone photos are fine: the site makes them smaller automatically.", type: image, list: true }
      - { name: featured, label: "Show in the top carousel", type: boolean }
      - { name: hidden, label: "Hide from the site", type: boolean }
      - { name: order, type: number, hidden: true }
''' + adv(('title', 'Name', 'string'))
def gallery(name, label, path, desc, sub=False):
    return '''  - name: %s
    label: %s
    description: %s
    type: collection
    path: %s
    format: json
    filename: "{primary}.json"%s
    view:
      fields: [ images, title_en, category, featured ]%s
      primary: title_en
      sort: [ title_en ]
      search: [ title_en ]
    fields:
%s''' % (name, q(label), q(desc), path, '\n    subfolders: true' if sub else '', '\n      layout: tree' if sub else '', piece_fields)
cv = ''.join('''      - name: %s
        label: %s
        type: object
        list: true
        fields:
          - { name: year, label: Year, type: string }
          - { name: text, label: Text, type: text }
''' % (k, q(l)) for k, l in [('education', 'Education list'), ('exhibitions', 'Selected exhibitions list'), ('awards', 'Awards and honors list')])
y = '''# Admin panel for rozinglass.com (Pages CMS). Made by tools_make_panel.py: change that file, not this one.
# Save your changes, then press "Publish site" to put them live.
media:
  input: images/media
  output: images/media
  extensions: [ jpg, jpeg, png, webp, mp4 ]

content:
''' + section('top_banner', '1 · Top banner', 'The big photo or video at the top of the home page.',
  '      - { name: photo, label: "Banner photo", type: image }\n      - { name: video, label: "Banner video (optional, mp4)", type: file }\n', show=False) + '''
''' + section('artist_statement', '2 · Artist statement', 'Olga\'s statement and photo.', '      - { name: photo, label: Photo, type: image }\n') + '''
''' + gallery('gallery_all', '3 · Gallery · All pieces', 'content/gallery', 'Every piece, in its rubric folders. "Add an entry" here adds a new piece; it is placed in its rubric when you publish.', True) + '''
''' + gallery('gallery_blown', '3 · Gallery · Blown', 'content/gallery/blown', 'The pieces in the "Blown" rubric.') + '''
''' + gallery('gallery_sculpted', '3 · Gallery · Hot sculpted', 'content/gallery/sculpted', 'The pieces in the "Hot sculpted" rubric.') + '''
''' + section('gallery', '3 · Gallery · Titles and options', 'The gallery heading, buttons and options.',
  '      - { name: first_count, label: "Pieces shown before \\"Show all\\"", type: number }\n      - { name: carousel_seconds, label: "Seconds per photo in the top carousel", type: number }\n') + '''
  - name: shop_items
    label: "4 · Shop · Pieces for sale"
    description: "Status \\"Available\\" with a price can be bought."
    type: collection
    path: content/shop
    format: json
    filename: "{primary}.json"
    view:
      fields: [ images, title_en, status, price ]
      primary: title_en
      sort: [ title_en ]
    fields:
''' + names + '''      - { name: description_en, label: "Short description", type: text }
      - { name: price, label: "Price in shekels (₪)", type: number }
      - { name: status, label: Status, type: select, options: { values: [ { value: available, label: "Available" }, { value: sold, label: "Sold" }, { value: soon, label: "Coming soon" } ] } }
      - { name: images, label: Photos, type: image, list: true }
      - { name: paypal, label: "PayPal payment link (optional)", type: string }
      - { name: hidden, label: "Hide from the site", type: boolean }
      - { name: order, type: number, hidden: true }
''' + adv(('title', 'Name', 'string'), ('description', 'Short description', 'text')) + '''
''' + section('shop', '4 · Shop · Titles', 'The shop heading and buttons.') + '''
''' + section('custom_pieces', '5 · Custom pieces', 'The "Custom pieces" block under the shop.') + '''
''' + section('education_and_experience', '6 · Education and experience', 'The three lists and their headings.', cv) + '''
''' + section('contact', '7 · Contact', 'Contact details (used all over the site) and the contact section.', '''      - name: details
        label: Contact details
        type: object
        fields:
          - { name: phone, label: "Phone (as shown)", type: string }
          - { name: whatsapp, label: "WhatsApp number (digits with country code)", type: string }
          - { name: email, label: Email, type: string }
          - { name: instagram, label: "Instagram link", type: string }
          - { name: facebook, label: "Facebook link", type: string }
          - { name: youtube, label: "YouTube link", type: string }
''') + '''
  - name: pages
    label: "8 · Extra pages"
    description: "Pages such as Glass care or Workshops. Each gets its own address in all three languages."
    type: collection
    path: content/pages
    format: json
    filename: "{primary}.json"
    view:
      fields: [ title_en, show_in_menu ]
      primary: title_en
    fields:
''' + names.replace('"Name"', '"Page title"') + '''      - { name: body_en, label: "Page text", type: rich-text, options: { format: html } }
      - { name: show_in_menu, label: "Show in the menu", type: boolean }
      - { name: hidden, label: "Hide this page", type: boolean }
      - { name: order, type: number, hidden: true }
''' + adv(('title', 'Page title', 'string'), ('body', 'Page text', 'rich-text')) + '''
  - name: order
    label: "9 · Order of pieces"
    description: "Drag the pieces up and down (⠿ handle) to set their order on the site, then Save and Publish. New pieces are added at the end when you publish."
    type: file
    path: content/order.json
    format: json
    fields:
      - name: gallery
        label: Gallery order
        type: object
        list: true
        fields:
          - { name: photos, label: "Photos (to change them, open the piece in the Gallery)", type: image, list: true, readonly: true }
          - { name: piece, label: Piece, type: string, readonly: true }
      - name: shop
        label: Shop order
        type: object
        list: true
        fields:
          - { name: photos, label: "Photos (to change them, open the piece in the Gallery)", type: image, list: true, readonly: true }
          - { name: piece, label: Piece, type: string, readonly: true }
      - name: pages
        label: "Pages order (menu)"
        type: object
        list: true
        fields:
          - { name: piece, label: Page, type: string, readonly: true }

''' + section('menu_and_footer', '10 · Menu and footer', 'Menu items, footer and small labels.', show=False) + '''
''' + section('cart_and_form', '11 · Cart and contact form', 'Wording of the shopping cart and the contact form.', show=False) + '''
  - name: settings
    label: "12 · Design and settings"
    type: file
    path: content/settings.json
    format: json
    fields:
      - name: design
        label: Design
        type: object
        fields:
          - { name: accent, label: "Main color (title lines, buttons). Format #37718d", type: string }
          - { name: highlight, label: "Highlight color (selected text). Format #e8742a", type: string }
          - { name: heading_font, label: "Headings font", type: select, options: { values: [ Oswald, Playfair Display, Cormorant Garamond, Montserrat, Raleway, Josefin Sans ] } }
          - { name: body_font, label: "Text font", type: select, options: { values: [ Open Sans, Lato, Nunito Sans, Source Sans 3, Lora ] } }
      - name: translation
        label: Translation
        type: object
        fields:
          - { name: automatic, label: "Translate automatically on Publish", description: "Write or change a text in any one language; the other two are translated when you press Publish site.", type: boolean }

actions:
  - name: publish
    label: "Publish site"
    workflow: deploy.yml
    confirm:
      title: "Publish the site?"
      message: "Your saved changes will go live in about a minute."
      button: "Publish"
'''
open(R + '.pages.yml', 'w', encoding='utf8').write(y)
print('wrote .pages.yml')
