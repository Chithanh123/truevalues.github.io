"""Read the reviewed v2 workbooks. Optional author tool, never run by Pages."""
import json
import re
import sys
from collections import Counter
from pathlib import Path

from openpyxl import load_workbook


# Display metadata for the Vietnamese topic labels in the editorial workbook.
TOPICS = {
    "Giá trị chính trị gốc": "Political values",
    "Tiền đề chính trị gốc": "Political assumptions",
    "Tình huống gốc": "Original situations",
    "Gia đình, hôn nhân và chăm sóc": "Family, marriage and care",
    "Y tế": "Healthcare",
    "Hiến tạng": "Organ donation",
    "Trí tuệ nhân tạo": "Artificial intelligence",
    "Sở hữu trí tuệ": "Intellectual property",
    "Tài trợ nghệ thuật": "Arts funding",
    "Quan hệ công tư và đất đai": "Public–private partnerships and land",
    "Đời sống, lựa chọn và an toàn": "Daily life, choice and safety",
    "Tài trợ khoa học": "Science funding",
    "Quyền và hỗ trợ người khuyết tật": "Disability rights and support",
    "Phân công chăm sóc trong gia đình": "Care responsibilities at home",
    "Quản trị dữ liệu và tự động hóa": "Data governance and automation",
    "Quản trị tài nguyên chung": "Governing shared resources",
    "Lao động qua nền tảng": "Platform work",
    "Phân phối giá trị sản xuất": "Distribution of production value",
    "Thiết chế, kinh tế và văn hóa": "Institutions, economics and culture",
    "Cá nhân và thiết chế": "Individuals and institutions",
    "Phương pháp đánh giá chính sách": "Policy evaluation methods",
    "Quan hệ quốc tế": "International relations",
    "Quyền khẩn cấp": "Emergency powers",
    "Độ tin cậy của suy luận": "Reliability of inferences",
    "Tiền đề về lợi ích chính trị": "Assumptions about political interests",
    "Cấu trúc quyền lực": "Power structures",
    "Tự do và sự lệ thuộc": "Freedom and dependence",
    "Phân phối và nghĩa vụ": "Distribution and obligations",
    "Quản trị nơi làm việc": "Workplace governance",
    "Tư cách thành viên chính trị": "Political membership",
    "Tôn giáo và lí lẽ công": "Religion and public reason",
    "Khắc phục bất bình đẳng": "Addressing inequality",
    "Sinh thái và nghĩa vụ liên thế hệ": "Ecology and intergenerational duties",
    "Chính danh và tự quản": "Legitimacy and self-government",
    "Khí hậu và năng lượng": "Climate and energy",
    "Thể chế và giám sát": "Institutions and oversight",
    "Thay đổi thể chế": "Institutional change",
    "Tri thức và bằng chứng": "Knowledge and evidence",
    "Di cư và tư cách thành viên": "Migration and membership",
    "Việc làm và điều kiện lao động": "Jobs and working conditions",
    "Thông tin số và quyền cá nhân": "Digital information and individual rights",
    "Quyền tự quyết khi chi tiêu": "Autonomy in spending",
    "Trách nhiệm khi chi tiêu": "Responsibility in spending",
    "Trách nhiệm hình sự của pháp nhân": "Criminal liability of legal entities",
}


def read(path):
    book = load_workbook(path, read_only=True, data_only=True)
    sheets = {s.title: [row for row in s.values if any(row)][3:] for s in book}
    book.close()
    return sheets


def require(condition, message):
    if not condition:
        raise ValueError(message)


def bilingual(vi, en):
    require(vi.strip() and en.strip(), "Missing text")
    require(sorted(re.findall(r'\d+', vi)) == sorted(re.findall(r'\d+', en)), "Check figures: " + vi)
    return dict(vi=vi.strip(), en=en.strip())


def convert(bank, author, sheet):
    items = {}
    for key, topic, vi, en, note, _, _ in bank['Mệnh đề']:
        require(key not in items, key)
        # Some source notes repeat the whole purpose verbatim after the limit.
        purpose, sep, limit = note.partition(' Interpretation limit: ')
        if sep and limit.endswith(' ' + purpose):
            note = purpose + sep + limit.removesuffix(' ' + purpose)
        items[key] = dict(id=key, topic=topic, note=note, statement=bilingual(vi, en))
    require(len(items) == 200, "Expected 200 statements")
    for key, title, topic, note, _, _ in bank['Danh mục tình huống']:
        require(key not in items, key)
        items[key] = dict(id=key, topic=topic, title=title, note=note, parts=[])
    for key, number, vi, en in bank['Nội dung tình huống']:
        parts = items[key]['parts']
        require(number == len(parts) + 1, key)
        parts.append(bilingual(vi, en))
    active = [row[0] for row in bank['Sổ rà soát'] if row[3] != 'Chuyển dự phòng']
    require(len(items) == 236 and Counter(active) == Counter(items.keys()), "Review register mismatch")
    require(all(item.get('statement') or item.get('parts') for item in items.values()), "Empty item")

    core = []
    for source, form in zip(author['50 mệnh đề'], sheet['Mệnh đề'], strict=True):
        code, key, _, vi, en, *_ = source
        require((code, vi, en) == form[:3] and bilingual(vi, en) == items[key]['statement'], code)
        core.append(dict(code=code, id=key))
    for source, form in zip(author['5 tình huống'], sheet['Trả lời tình huống'], strict=True):
        code, key, title, *_ = source
        require((code, title) == form[:2], code)
        parts = items[key]['parts']
        reviewed = [bilingual(v, e) for k, n, v, e in author['Đề tình huống'] if k == code]
        require(parts == reviewed, key)
        # The response sheet adds A/B/C to the three housing options.
        for part, (n, vi, en) in zip(parts, sheet[code][:-1], strict=True):
            prefix = {10: 'A. ', 13: 'B. ', 16: 'C. '}.get(n, '') if code == 'TH01' else ''
            require({lang: prefix + s for lang, s in part.items()} == bilingual(vi, en), code)
        core.append(dict(code=code, id=key, title=bilingual(title, form[2])))
    require(len(core) == len({x['id'] for x in core}) == 55, "Invalid core")
    require({q['topic'] for q in items.values()} == set(TOPICS), "Check topic translations")
    return dict(version='truevalues-v2', core=core, topics=TOPICS, items=list(items.values()))


if __name__ == '__main__':
    _, full, author, form = sys.argv
    data = convert(read(full), read(author), read(form))
    path = Path(__file__).resolve().parents[1] / 'data/truevalues-v2.json'
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
