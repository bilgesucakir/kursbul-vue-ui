/** A picker (DateField, DateRangeField, TimeField) found by the data-test on its root: read its value, set it as a click would. */
interface PickerWrapper {
  props: (key: string) => unknown
  vm: { $emit: (event: string, value: unknown) => void }
}

export function picker(w: { findComponent: (selector: string) => unknown }, selector: string): { value: unknown; set: (v: unknown) => void } {
  const c = w.findComponent(selector) as unknown as PickerWrapper
  return {
    get value() {
      return c.props('modelValue')
    },
    set(v: unknown) {
      c.vm.$emit('update:modelValue', v)
    },
  }
}
