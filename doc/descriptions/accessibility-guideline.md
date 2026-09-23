# Accessibility Guideline

## Rules of Aria

### First Rule of ARIA
**Do not use ARIA if you can achieve the same semantics with a native HTML element or attribute!**

### Second Rule of ARIA
**Do not change native semantics, unless you really have to.**

For example: Developer wants to build a heading that's a tab.

Do **not** do this:  
`<h2 role=tab>heading tab</h2>`

Do this:  
`<div role=tab><h2>heading tab</h2></div>`

### Third Rule of ARIA
**All interactive ARIA controls must be usable with the keyboard.**

If you create a widget that a user can click or tap or drag or drop or slide or scroll, a user must also be able to navigate to the widget and perform an equivalent action using the keyboard.

### Fourth Rule of ARIA
**Do not use role="presentation" or aria-hidden="true" on a focusable element.**

Using either of these on a focusable element will result in some users focusing on 'nothing'.

### Fifth Rule of ARIA
**All interactive elements must have an accessible name.**

[Source](https://w3c.github.io/using-aria) 

## General

[ARIA Attributes](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes)  
[ARIA Roles](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles)  
[Check support of ARIA-tags](https://a11ysupport.io/)

### Labeling

Certain elements get their name from the content they contain. For example, the following link is named "Home".  
`<a href="/">Home</a>`

Elements having one of the following
roles
are, by default, named by a string calculated from their descendant content:
* button
* cell
* checkbox
* columnheader
* gridcell
* heading
* link
* menuitem (content contained in a child menu element is excluded.)
* menuitemcheckbox
* menuitemradio
* option
* radio
* row
* rowheader
* switch
* tab
* tooltip
* treeitem (content included in a child group element is excluded.)

If an element isn't named by their content, you need to label it.  
Prefer to use visual labels, either by using `<label for="id">text</label>` or `aria-labelledby="id"`.

If there isn't a visual label use `aria-label`, also set a title to provide a visual tooltip on hover. 

If there is a help text or something similar, you can use `aria-describedby` to refer to that help text. But this should be a simple text.
Is it a more complex description (html structured elements with parts of the description) use `aria-details`

[More Detail](https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/)

### aria-hidden="true" vs role="presentation"
`aria-hidden="true"` will remove the element and it's descendants from the accessibility tree and hide it from assistive technology.

`role=none` or `role=presentation` will remove the implicit ARIA semantics of an element.  
For example `<h1 role="none">text</h1>` is equivalent to `<div>text</div>` for assistive technology.

[More Detail](https://www.scottohara.me/blog/2018/05/05/hidden-vs-none.html)

### Interactive controls must not be nested
Focusable elements with an interactive control ancestor (any element that accepts user input such as button or anchor elements) are not announced by screen readers and create an empty tab stop. That is, you could tab to the element but the screen reader will not announce its name, role, or state.

[Source](https://dequeuniversity.com/rules/axe/4.10/nested-interactive)

### Focusindicator
A user that navigates with keyboard needs to know where he is on the page at all times.
You can achieve that by giving the focused element an outline. By using `:focus-visible` instead of `:focus` it will not be visible when focusing an element with a mouse.
Make sure to use a color with high contrast.

The Variable `@focus-outline` can be used for standard focus outlines.

[MDN :focus-visible](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible)

## Elements

### Buttons
Buttons must have a clear label that describes their purpose.  
For example: `<button>Submit</button>`

If the button changes another elemnent or component, you should use `aria-controls` and `aria-expanded`. 

If the button is a toggle button, use `aria-checked` to inform the user about the state of the button.

### Images
Use `alt` attribute instead of `aria-label`.

Decorative images can be hidden from assistive technology with `alt=""`.

### Icons
Non decorative icons should be accompanied by visible text, this increases visibility and enlarges the clickable area.

If the icon is decorative or next to a visual label, hide it with `aria-hidden`.

### Iframes
Iframes should always have a title.  
Best Practice is to give the document inside the iframe the same title.

### Lists
`<ul>` and `<ol>` must only directly contain `<li>`, `<script>` or `<template>` elements.

Screen readers have a specific way of announcing lists. This feature makes lists clearer to understand, but will only work if lists are properly structured.

[More Detail](https://dequeuniversity.com/rules/axe/4.10/list?application=AxeFirefox)

### Tables

Every table needs to have a name, so the user knows what data it contains. For this you can use `caption` or alternatively `aria-label`. Simply putting a heading before the table is not enough, since users with screenreaders can skip directly to the table.

For each Tableheader you need to specify if it's a row or column header, you can do that with `scope`.

If a column is sortable, you can tell the user in which direction it's sorted with `aria-sort`
[More Detail](https://dequeuniversity.com/rules/axe/4.10/list)

## Structural Navigation
It's important to provide a clear structure and make it easy for users with a screen reader to navigate the website.
Screen reader users can use keyboard shortcuts to navigate directly to headings or elements with landmark roles.

## Headings
Ensure that the page or at least one of its frames contains a level-one heading. 
Generally, it is a best practice to ensure that the beginning of a page's main content starts with a `<h1>` element, and also to ensure that the page contains only one `<h1>` element.

You should use the standard `<h1>` - `<h6>` elements if possible. Alternatively you can use `role="heading"` and `aria-level="1-6"`.

[More Detail](https://dequeuniversity.com/rules/axe/4.10/page-has-heading-one)

## Landmarks
Ensure there is a navigation point to the primary content of the page. If the page contains iframe elements, each iframe should contain either no main landmarks or just one.  
Ensure all content is contained within a landmark region, designated with HTML5 landmark elements and/or ARIA landmark regions. 

Every concrete landmark role has its corresponding HTML semantic element:

|ARIA Role     | HTML Element|
|--------------|-------------|
|banner        | `<header>`  |
|complementary | `<aside>`   |
|contentinfo   | `<footer>`  |
|form          | `<form>`    |
|main          | `<main>`    |
|navigation    | `<nav>`     |
|region        | `<section>` |
|search        | `<search>`  |

### Inputs / Form Fields
If possible use the already existing form input components (e.g. `text-form-input`). If it have to be a new field component, consider the following:
* The field should be labeled (maybe the parrent component does it already), else prefer to use visual labels, either by using `<label for="id">text</label>` or `aria-labelledby="id"` on the input/field itself.
* The field should have a addtitional descriptions, see `aria-describedby="id"`, `aria-description="some description"` or `aria-details="id"`
* If the field value or the field itself is invalid
 * the field (on the `<input>` if possible) should be marked as invalid with `aria-invalid="true"` 
 * a error description should be accessible (simple text/text-node with `aria-description` or `aria-describedby` or if complex like the additional descriptions with `aria-details`)
 * both information have to be on an interactive element (input, button, `[tabindex]`, ...) of the form input component

[More Detail](https://blog.pope.tech/2022/10/03/a-beginners-guide-to-form-accessibility/)
[More Detail](https://webaim.org/techniques/formvalidation/)