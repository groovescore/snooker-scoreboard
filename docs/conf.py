# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

# Configuration file for the Sphinx documentation builder.
#
# For the full list of built-in configuration values, see the documentation:
# https://www.sphinx-doc.org/en/master/usage/configuration.html

from docutils import nodes
from sphinx.roles import XRefRole

# -- Project information -----------------------------------------------------
# https://www.sphinx-doc.org/en/master/usage/configuration.html#project-information

project = 'Groovescore'
copyright = '2022-2027 Jani Nikula'
author = 'Jani Nikula'

# -- General configuration ---------------------------------------------------
# https://www.sphinx-doc.org/en/master/usage/configuration.html#general-configuration

extensions = []


def dev_badge(name, rawtext, text, lineno, inliner, options=None, content=None):
    links, messages = XRefRole()('std:ref', rawtext, text, lineno, inliner)
    return [nodes.inline('', '', *links, classes=['dev-badge'])], messages


def setup(app):
    app.add_role('dev-badge', dev_badge)


rst_epilog = """
.. |dev| replace:: :dev-badge:`development-version`
"""

templates_path = ['_templates']
exclude_patterns = ['_build']

# -- Options for HTML output -------------------------------------------------
# https://www.sphinx-doc.org/en/master/usage/configuration.html#options-for-html-output
# https://shibuya.lepture.com/

html_theme = 'shibuya'
html_title = project
html_static_path = ['_static']
html_css_files = ['groovescore.css']

html_theme_options = {
    'accent_color': 'jade',
    'show_ai_links': False,
    'nav_socials': [],
    'nav_links': [
        {'title': 'Open scoreboard', 'url': 'https://groovescore.app/scoreboard/'},
    ],
    'github_url': 'https://github.com/groovescore/snooker-scoreboard',
}
