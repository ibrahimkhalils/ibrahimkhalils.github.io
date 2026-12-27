---
# Unpublished template. Create content/stream/blog/<slug>/index.md.
title: "{{ .File.ContentBaseName | humanize }}"
draft: true
date: {{ .Date }}
# publishDate: 2030-01-01T10:00:00+01:00
# lastmod: 2030-01-02T10:00:00+01:00
authors: [me]
comments: true
discussion_id: "{{ .File.ContentBaseName }}"
writing_language: en # en or bn
subtitle: ""
summary: "" # HugoBlox uses this for SEO and sharing
# description: "" # fallback when summary is omitted
category: ""
categories: [] # additional categories
article_type: ""
tags: []
featured: false
image:
  filename: "" # or add featured.jpg to this bundle
  alt_text: ""
  caption: ""
  credit: ""
# image.filename or featured.jpg is also the social sharing image.
# display_image: cover.jpg # override the visible illustration while keeping the social image
# gallery:
#   - file: map.jpg
#     alt: ""
#     caption: ""
# series_name: ""
# series_description: ""
# sequence: 1
# translation: /stream/blog/other-slug
# related_articles: [/stream/blog/another-slug]
# reading_minutes: 5
toc: true
# math: true
# references: ["[Source title](https://...)"]
---
