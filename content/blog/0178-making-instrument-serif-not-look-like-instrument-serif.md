---
title: 'Making Instrument Serif not look like Instrument Serif'
date: '2026-12-30T15:47:13.799Z'
lastmod: '2026-12-30T15:47:13.799Z'
theme: '#fcf9f8'
tags: []
categories: []
status: unlisted
noindex: true
codepen: false
twitter: false
id: 178
---

Different typefaces gain popularity for various reasons but Instrument Serif is one that has become a bit of a joke due to Claude’s overreliance on it. It’s not a bad choice overall, just when you look at the output of it from Claude and make zero modifications it’s probably going to look sloppy.

Why I’m writing this is I’ve reviewed hundreds of portfolios recently and there’s a clear shift in people using Claude and calling it a day with seemingly little design direction. Where a template might have been fine in the past it’s not anymore. I have seen too many portfolios that look identical.

<figure>
  <div className="sandbox">
    <SerifHero />
  </div>
  <figcaption><Fig>1</Fig> Instrument Serif as it comes</figcaption>
</figure>

## Line height

<figure>
  <Images
    compare
    description="Compare the default and a tighter line height"
    options={[
      { label: 'Off', value: 0 },
      { label: 'On', value: 1, default: true }
    ]}
  >
    <SerifHero />
    <SerifHero leading={0.92} />
  </Images>
  <figcaption><Fig>2</Fig> Line height from 1.2 to 0.92</figcaption>
</figure>

## Letter spacing

<figure>
  <Images
    compare
    description="Compare the default and tighter tracking"
    options={[
      { label: 'Off', value: 0 },
      { label: 'On', value: 1, default: true }
    ]}
  >
    <SerifHero leading={0.92} />
    <SerifHero leading={0.92} tracking="-0.03em" />
  </Images>
  <figcaption><Fig>3</Fig> Letter spacing from 0 to −0.03em</figcaption>
</figure>

## The italic word

<figure>
  <Images
    compare
    description="Compare the title with and without words in italic"
    options={[
      { label: 'Off', value: 0 },
      { label: 'On', value: 1, default: true }
    ]}
  >
    <SerifHero leading={0.92} tracking="-0.03em" />
    <SerifHero leading={0.92} tracking="-0.03em" italic={false} />
  </Images>
  <figcaption><Fig>4</Fig> The title in one style and one colour</figcaption>
</figure>

## Alternate letters

<figure>
  <Images
    compare
    description="Compare the default letters and their alternates"
    options={[
      { label: 'Off', value: 0, default: true },
      { label: 'On', value: 1 },
      { label: 'Compare', value: 2 }
    ]}
  >
    <SerifLetters />
    <SerifLetters alternates />
    <SerifLetters compare />
  </Images>
  <figcaption><Fig>5</Fig> The a, c, d, e and g in stylistic set 1</figcaption>
</figure>

## Weight

<figure>
  <Images
    compare
    description="Compare the only weight with a slightly heavier one"
    options={[
      { label: 'Off', value: 0 },
      { label: 'On', value: 1, default: true }
    ]}
  >
    <SerifHero leading={0.92} tracking="-0.03em" italic={false} alternates />
    <SerifHero leading={0.92} tracking="-0.03em" italic={false} alternates weight="0.014em" />
  </Images>
  <figcaption><Fig>6</Fig> A 0.014em stroke on the title</figcaption>
</figure>

## Alignment

<figure>
  <Images
    compare
    description="Compare the hero centred and aligned to the left"
    options={[
      { label: 'Off', value: 0 },
      { label: 'On', value: 1, default: true }
    ]}
  >
    <SerifHero leading={0.92} tracking="-0.03em" italic={false} alternates weight="0.014em" />
    <SerifHero leading={0.92} tracking="-0.03em" italic={false} alternates weight="0.014em" align="left" />
  </Images>
  <figcaption><Fig>7</Fig> The hero aligned to the left</figcaption>
</figure>

## Colour and pairing

<figure>
  <Images
    compare
    description="Compare the hero as it comes with every change made"
    options={[
      { label: 'Before', value: 0 },
      { label: 'After', value: 1, default: true }
    ]}
  >
    <SerifHero />
    <SerifHero leading={0.92} tracking="-0.03em" italic={false} alternates weight="0.014em" align="left" theme="own" />
  </Images>
  <figcaption><Fig>8</Fig> Where it started and where it ended up</figcaption>
</figure>
