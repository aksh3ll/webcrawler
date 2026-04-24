from urllib.parse import urlparse
from bs4 import BeautifulSoup


def normalize_url(url: str) -> str:
    parsed = urlparse(url)
    path = parsed.path.rstrip("/")
    return f"{parsed.netloc}{path}"


def get_heading_from_html(html_content: str) -> str:
    soup = BeautifulSoup(html_content, 'html.parser')
    heading = soup.find('h1')
    return heading.string if heading else None


def get_first_paragraph_from_html(html_content: str) -> str:
    soup = BeautifulSoup(html_content, 'html.parser')
    if main := soup.find('main'):
        first_paragraph = main.find('p')
    else:
        first_paragraph = soup.find('p')
    return first_paragraph.string if first_paragraph else None
