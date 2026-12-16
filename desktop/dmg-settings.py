# Finder layout only. Artwork is rendered separately by Installer.swift.
format = "UDZO"
filesystem = "HFS+"
files = ["dist/TokenGotchi.app"]
symlinks = {"Applications": "/Applications"}
# Keep Finder metadata off the signed app bundle.
icon = "dist/TokenGotchi.app/Contents/Resources/Treehouse.icns"
background = "dist/Install.png"
window_rect = ((175, 175), (660, 416))
icon_locations = {"TokenGotchi.app": (163, 211), "Applications": (497, 211)}
default_view = "icon-view"
icon_size = 112
text_size = 14
show_toolbar = False
show_sidebar = False
show_status_bar = False
show_pathbar = False
show_tab_view = False
