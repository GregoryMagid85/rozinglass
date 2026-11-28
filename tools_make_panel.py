"""Writes .pages.yml, the layout of the admin panel (Pages CMS), so the panel follows the site.
Run after adding a section, a text or a kind of block:  python3 tools_make_panel.py"""
import json, os
R = os.path.dirname(os.path.abspath(__file__)) + '/'
q = lambda s: json.dumps(s, ensure_ascii=False)
AUTO = 'Write in English. Hebrew and Russian are translated automatically when you press Publish site. To check or correct them, open "Translations" at the bottom of the menu.'

def texts_block(sec):
    d = json.load(open(R + 'content/sections/%s.json' % sec, encoding='utf8'))['texts']
    o = '      - name: texts\n        label: Texts\n        description: %s\n        type: object\n        fields:\n' % q(AUTO)
    for k, v in d.items():
        if k in ('scroll', 'drag'): continue
        o += '          - { name: %s, label: %s, type: %s }\n' % (k, q((v or k)[:70]), 'text' if len(v or '') > 70 else 'string')
    return o

def section(sec, label, desc, extra=''):
    return '''  - name: %s
    label: %s
    description: %s
    type: file
    path: content/sections/%s.json
    format: json
    fields:
%s%s
''' % (sec, q(label), q(desc), sec, extra, texts_block(sec))

NAME = '      - { name: title_en, label: Name, description: %s, type: string, required: true }\n' % q(AUTO)
PIECE = NAME + '''      - { name: category, label: Rubric, description: "Changing it moves the piece to that rubric when you publish.", type: select, options: { values: [ { value: blown, label: "Blown" }, { value: sculpted, label: "Hot sculpted" } ] } }
      - { name: images, label: Photos, description: "Drag the ⠿ handle to reorder. The first photo is the main one. Phone photos are fine: the site makes them smaller automatically.", type: image, list: true }
      - { name: featured, label: "Show in the top carousel", type: boolean }
      - { name: new, label: "New work (shown under \"Fresh from the furnace\" with a New badge)", description: "Switch it off when the piece is no longer new.", type: boolean }
      - { name: hidden, label: "Hide from the site", type: boolean }
      - { name: order, type: number, hidden: true }
'''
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
%s
''' % (name, q(label), q(desc), path, '\n    subfolders: true' if sub else '', '\n      layout: tree' if sub else '', PIECE)

CV = ''.join('''      - name: %s
        label: %s
        type: object
        list: true
        fields:
          - { name: year, label: Year, type: string }
          - { name: text, label: Text, type: text }
''' % (k, q(l)) for k, l in [('education', 'Education list'), ('work', 'Teaching and studio work list'), ('exhibitions', 'Selected exhibitions list'), ('awards', 'Awards and honors list')])

BUILTIN = [('banner', 'Top banner (photo or video)'), ('statement', 'Artist statement'), ('gallery', 'Gallery'), ('shop', 'Shop'),
           ('custom', 'Custom pieces'), ('experience', 'Education and experience'), ('contact', 'Contact')]
BLOCKS = ''.join('''          - name: %s
            label: %s
            fields:
              - { name: hidden, label: "Hide this block for now", description: "Its texts and photos are edited in the section of the same name in the menu.", type: boolean }
''' % (n, q(l)) for n, l in BUILTIN) + '''          - name: text
            label: "Text (your own text and photos)"
            fields:
              - { name: heading_en, label: "Heading (optional)", type: string }
              - { name: body_en, label: Text, description: %s, type: rich-text, options: { format: html } }
              - { name: hidden, label: "Hide this block for now", type: boolean }
''' % q(AUTO)

y = '''# Admin panel for rozinglass.com (Pages CMS). Made by tools_make_panel.py: change that file, not this one.
# Save your changes, then press "Publish site" to put them live.
media:
  input: images/media
  output: images/media
  extensions: [ jpg, jpeg, png, webp, mp4 ]

content:
  - name: pages
    label: "Pages"
    description: "Every page of the site. Home is the main page. Each page is a list of blocks: add, remove or drag them to build the page. Unpublished pages are not on the site."
    type: collection
    path: content/pages
    format: json
    filename: "{primary}.json"
    view:
      fields: [ title_en, published, show_in_menu ]
      primary: title_en
      sort: [ title_en ]
    fields:
      - { name: title_en, label: "Page name", description: %s, type: string, required: true }
      - { name: published, label: "Published (on the site)", type: boolean }
      - { name: show_in_menu, label: "Show in the menu", type: boolean }
      - name: sections
        label: "Blocks on this page (drag ⠿ to reorder)"
        type: block
        list: true
        blockKey: type
        blocks:
%s      - { name: order, type: number, hidden: true }

''' % (q(AUTO), BLOCKS)
y += section('top_banner', '· Top banner', 'The big photo or video at the top of the home page.',
             '      - { name: photo, label: "Banner photo", type: image }\n      - { name: video, label: "Banner video (optional, mp4)", description: "After you publish, the moving preview and the check below show what the video really is.", type: file }\n      - { name: video_preview, label: "Video preview (moving, updated on Publish)", type: image, readonly: true }\n      - { name: video_check, label: "Video check", type: string, readonly: true }\n')
y += section('artist_statement', '· Artist statement', "Olga's statement and photo.", '      - { name: photo, label: Photo, type: image }\n')
y += gallery('gallery_all', '· Gallery · All pieces', 'content/gallery', 'Every piece, in its rubric folders. "Add an entry" adds a new piece; it is placed in its rubric when you publish.', True)
y += gallery('gallery_blown', '· Gallery · Blown', 'content/gallery/blown', 'The pieces in the "Blown" rubric.')
y += gallery('gallery_sculpted', '· Gallery · Hot sculpted', 'content/gallery/sculpted', 'The pieces in the "Hot sculpted" rubric.')
y += section('gallery', '· Gallery · Titles and options', 'The gallery heading, buttons and options.',
             '      - { name: first_count, label: "Pieces shown before \\"Show all\\"", type: number }\n      - { name: carousel_seconds, label: "Seconds per photo in the top carousel", type: number }\n')
y += '''  - name: shop_items
    label: "· Shop · Pieces for sale"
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
''' + NAME + '''      - { name: description_en, label: "Short description", type: text }
      - { name: price, label: "Price in shekels (₪)", type: number }
      - { name: status, label: Status, type: select, options: { values: [ { value: available, label: "Available" }, { value: sold, label: "Sold" }, { value: soon, label: "Coming soon" } ] } }
      - { name: images, label: Photos, type: image, list: true }
      - { name: paypal, label: "PayPal payment link (optional)", type: string }
      - { name: hidden, label: "Hide from the site", type: boolean }
      - { name: order, type: number, hidden: true }

'''
y += section('shop', '· Shop · Titles', 'The shop heading and buttons.')
y += section('custom_pieces', '· Custom pieces', 'The "Custom pieces" block.')
y += section('education_and_experience', '· Education and experience', 'The three lists and their headings.', CV)
y += section('contact', '· Contact', 'Contact details (used all over the site) and the contact section.', '''      - name: details
        label: Contact details
        type: object
        fields:
          - { name: phone, label: "Phone (as shown)", type: string }
          - { name: whatsapp, label: "WhatsApp number (digits with country code)", type: string }
          - { name: email, label: Email, type: string }
          - { name: instagram, label: "Instagram link", type: string }
          - { name: facebook, label: "Facebook link", type: string }
          - { name: youtube, label: "YouTube link", type: string }
''')
y += section('menu_and_footer', '· Header and footer (logo, tab icon, menu)', 'The black bar at the top of every page, the menu and the footer.',
             '      - { name: logo, label: "Logo (top bar)", description: "A PNG with a transparent background looks best. It is shown on the black bar.", type: image }\n      - { name: favicon, label: "Browser tab icon", description: "The little picture on the browser tab. Use a simple, bold square image; the site makes all the sizes.", type: image }\n')
y += section('cart_and_form', '· Cart and contact form', 'Wording of the shopping cart and the contact form.')
y += '''  - name: order
    label: "Order of pieces"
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
          - { name: photos, label: " ", type: image, list: true, readonly: true }
          - { name: piece, label: Piece, type: string, readonly: true }
      - name: pages
        label: "Pages order (menu)"
        type: object
        list: true
        fields:
          - { name: piece, label: Page, type: string, readonly: true }

  - name: translations
    label: "Translations (check or correct)"
    description: "Hebrew and Russian of every page, section and piece. They are filled in automatically when you publish. Change a word here and it stays as you wrote it, until you change the English again."
    type: collection
    path: content/translations
    format: json
    view:
      fields: [ of ]
      primary: of
      sort: [ of ]
      search: [ of ]
    fields:
      - { name: of, label: "Translations of", type: string, readonly: true }
      - name: items
        label: Texts
        type: object
        list: true
        fields:
          - { name: id, type: string, hidden: true }
          - { name: en, label: English, type: text, readonly: true }
          - { name: he, label: Hebrew, type: text }
          - { name: ru, label: Russian, type: text }

  - name: settings
    label: "Design and settings"
    type: file
    path: content/settings.json
    format: json
    fields:
      - name: design
        label: Design
        type: object
        fields:
          - { name: accent, label: "Main color (title lines, buttons)", description: "To change it: click the bin icon on the color, then Select, and pick a color from the palette. Save and Publish.", type: image, options: { path: images/media/swatches/palette, extensions: [ png ] } }
          - { name: highlight, label: "Highlight color (selected text)", description: "To change it: click the bin icon on the color, then Select, and pick a color from the palette. Save and Publish.", type: image, options: { path: images/media/swatches/palette, extensions: [ png ] } }
          - { name: heading_font, label: "Headings font", type: select, options: { values: [ Oswald, Playfair Display, Cormorant Garamond, Montserrat, Raleway, Josefin Sans ] } }
          - { name: body_font, label: "Text font", type: select, options: { values: [ Open Sans, Lato, Nunito Sans, Source Sans 3, Lora ] } }
      - name: translation
        label: Translation
        type: object
        fields:
          - { name: automatic, label: "Translate automatically on Publish", type: boolean }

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
