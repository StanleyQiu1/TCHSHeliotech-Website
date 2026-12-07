import sys, re, pathlib
site = pathlib.Path(sys.argv[1])
shell = pathlib.Path(__file__).parent / "shell"
header = (shell / "header.html").read_text()
footer = (shell / "footer.html").read_text()
for page in sys.argv[2:]:
    p = site / page
    s = p.read_text()
    href = page.replace(" ", "%20")
    h = header.replace(f'<a href="{href}">', f'<a href="{href}" aria-current="page">')
    s = re.sub(r'<header class="site-header">.*?</header>', lambda m: h, s, count=1, flags=re.S)
    s = re.sub(r'<footer class="site-footer">.*?(?=</body>)', lambda m: footer + "\n", s, count=1, flags=re.S)
    p.write_text(s)
    print("synced", page)
