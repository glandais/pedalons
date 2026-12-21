import { InputRule } from '@tiptap/core'
import { TaskItem, TaskList } from '@tiptap/extension-list'

/**
 * A list of tasks that keeps its spacing: `tiptap-markdown` gives its `tight` attribute to the two
 * other kinds of list only, and would put a blank line between the tasks at each save.
 */
export const MarkdownTaskList = TaskList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      tight: {
        default: true,
        parseHTML: (element) =>
          element.getAttribute('data-tight') === 'true' || !element.querySelector('p'),
        renderHTML: ({ tight }) => (tight ? { 'data-tight': 'true' } : {}),
      },
    }
  },
})

/**
 * A task of a « - [ ] » list, for both editors (docs/LEDGER_*.md WEB-374). Its box is named by its
 * own text: Tiptap's label is in English.
 *
 * Tiptap turns « [ ] » and a space into a task only out of a list: inside one it nests a list of
 * tasks in the item. « - [ ] » typed in full goes through a bullet first, so that item becomes the
 * task instead.
 */
export const MarkdownTaskItem = TaskItem.extend({
  addInputRules() {
    const type = this.type
    const inBullet = new InputRule({
      find: /^\s*\[([ xX]?)\]\s$/,
      handler: ({ state, range, match, chain }) => {
        const { $from } = state.selection
        // paragraph < listItem < bulletList, and the first paragraph of the item
        if ($from.depth < 3 || $from.node(-2).type.name !== 'bulletList' || $from.index(-1) !== 0)
          return null
        chain()
          .deleteRange(range)
          .toggleList('taskList', type.name)
          .updateAttributes(type.name, { checked: match[1].toLowerCase() === 'x' })
          .run()
      },
    })
    return [inBullet, ...(this.parent?.() ?? [])]
  },
}).configure({
  nested: true,
  a11y: { checkboxLabel: (node) => node.firstChild?.textContent ?? '' },
})
