import sys, pathlib
site, page, slug, title, desc, main_file = sys.argv[1:7]
shell = pathlib.Path(__file__).parent / "shell"
head = (shell / "head.html").read_text().replace("{{TITLE}}", title).replace("{{DESC}}", desc).replace("{{SLUG}}", slug).replace("{{SITEV}}", sys.argv[7] if len(sys.argv) > 7 else "24").replace("{{JSV}}", sys.argv[8] if len(sys.argv) > 8 else "22")
main = pathlib.Path(main_file).read_text()
out = head + (shell / "header.html").read_text() + "\n\n<main id=\"main\">\n\n" + main.strip() + "\n\n</main>\n\n" + (shell / "footer.html").read_text() + "\n</body>\n</html>\n"
pathlib.Path(site, page).write_text(out)
