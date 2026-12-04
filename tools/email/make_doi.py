"""Builds the branded double opt-in emails for Brevo (paste into Brevo: template -> 'Paste your code')."""
T={
'en':dict(dir='ltr',head="'Oswald','Arial Narrow',Arial,sans-serif",body="'Open Sans',Arial,sans-serif",
 pre='One click and you are on the list.',h='Please confirm your email',
 p1='Thank you for signing up for first pick of new pieces from Olga Rozin Glass.',
 p2='Every piece is blown by hand and is one of a kind. Confirm your email and Olga will write when new pieces are ready, before they go online.',
 btn='Yes, sign me up',ign='If you did not sign up, just ignore this email. You will not get anything else from us.',sig='Olga Rozin · Glass art studio, Ramat Gan',site='rozinglass.com'),
'he':dict(dir='rtl',head="'Heebo',Arial,sans-serif",body="'Heebo',Arial,sans-serif",
 pre='לחיצה אחת ואתם ברשימה.',h='נא לאשר את כתובת המייל',
 p1='תודה שנרשמתם לקבל זכות ראשונים על עבודות חדשות מאולגה רוזין – אמנות בזכוכית.',
 p2='כל עבודה נוצרת בניפוח ביד והיא יחידה במינה. אשרו את המייל ואולגה תכתוב כשעבודות חדשות מוכנות, לפני שהן עולות לאתר.',
 btn='כן, אני רוצה להירשם',ign='אם לא נרשמתם, פשוט התעלמו מהמייל הזה. לא תקבלו מאיתנו שום דבר נוסף.',sig='אולגה רוזין · סטודיו לאמנות בזכוכית, רמת גן',site='rozinglass.com'),
'ru':dict(dir='ltr',head="'Oswald','Arial Narrow',Arial,sans-serif",body="'Open Sans',Arial,sans-serif",
 pre='Один клик, и вы в списке.',h='Подтвердите ваш email',
 p1='Спасибо, что подписались, чтобы первыми узнавать о новых работах Olga Rozin Glass.',
 p2='Каждая работа выдута вручную и существует в единственном экземпляре. Подтвердите email, и Ольга напишет, когда новые работы будут готовы, ещё до появления на сайте.',
 btn='Да, подписаться',ign='Если вы не подписывались, просто проигнорируйте это письмо. Больше писем от нас не будет.',sig='Ольга Розин · Студия художественного стекла, Рамат-Ган',site='rozinglass.com'),
}
DARK = """.bg{background:#000000!important}.card{background:#111111!important}.ink{color:#e6e6e6!important}.h{color:#f2f2f2!important}.mute{color:#9c9c9c!important}.btn{background:#8cc3dc!important}.btn a{color:#0b2a36!important}"""
def html(lang, base='https://www.rozinglass.com', dark=False):
  """the confirmation email; dark=True forces the dark look (for the editor's preview); mail apps in dark mode get it by themselves"""
  t = T[lang]; B = base
  al='right' if t['dir']=='rtl' else 'left'
  css = '@media (prefers-color-scheme:dark){' + DARK + '}' + (DARK if dark else '')
  return f'''<!doctype html><html lang="{lang}" dir="{t['dir']}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>{t['h']}</title>
<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@400;600&family=Open+Sans:wght@400;600&family=Heebo:wght@400;500;700&display=swap" rel="stylesheet">
<style>a{{color:#37718d}}@media (max-width:620px){{.wrap{{width:100%!important}}.pad{{padding-left:22px!important;padding-right:22px!important}}}}{css}</style></head>
<body class="bg" style="margin:0;padding:0;background:#f2f2f2;-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{t['pre']}</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" class="wrap card" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff" dir="{t['dir']}">
<tr><td align="center" style="background:#000000;padding:22px 20px"><a href="{B}/" style="text-decoration:none"><img src="{B}/email/logo.png" width="84" alt="Olga Rozin" style="display:block;width:84px;height:auto;border:0"></a></td></tr>
<tr><td><img src="{B}/email/photo.jpg" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>
<tr><td class="pad ink" style="padding:34px 44px 8px;text-align:{al};font-family:{t['body']};color:#2b2b2b;font-size:15px;line-height:1.7">
<h1 class="h" style="margin:0 0 16px;font-family:{t['head']};font-weight:400;font-size:28px;line-height:1.2;letter-spacing:.02em;text-transform:uppercase;color:#111111">{t['h']}</h1>
<p style="margin:0 0 12px">{t['p1']}</p><p style="margin:0 0 26px">{t['p2']}</p></td></tr>
<tr><td class="pad" align="center" style="padding:0 44px 30px">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td class="btn" align="center" style="background:#37718d;border-radius:2px">
<a href="{{{{ doubleoptin }}}}" style="display:block;padding:15px 20px;font-family:{t['body']};font-weight:600;font-size:14px;letter-spacing:.06em;text-transform:uppercase;color:#ffffff;text-decoration:none">{t['btn']}</a></td></tr></table></td></tr>
<tr><td class="pad mute" style="padding:0 44px 30px;text-align:{al};font-family:{t['body']};font-size:13px;line-height:1.6;color:#777777">{t['ign']}</td></tr>
<tr><td align="center" style="background:#000000;padding:20px;font-family:{t['head']};font-size:13px;letter-spacing:.06em;color:#bbbbbb">{t['sig']}<br><a href="{B}/" style="color:#ffffff;text-decoration:none">{t['site']}</a></td></tr>
</table></td></tr></table></body></html>'''

if __name__ == '__main__':
  for lang in T: open(f'doi-{lang}.html','w').write(html(lang))
  print('ok')
