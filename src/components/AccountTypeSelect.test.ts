import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { setLang, t } from '@/i18n'
import type { AccountType } from '@/api/types'
import AccountTypeSelect from './AccountTypeSelect.vue'

setLang('tr')

describe('AccountTypeSelect', () => {
  it('shows the two account types as tiles and reports the chosen one', async () => {
    const w = mount(AccountTypeSelect, { props: { modelValue: 'USER' as AccountType, 'onUpdate:modelValue': (v: AccountType) => w.setProps({ modelValue: v }) } })
    expect(w.find('legend').text()).toBe(t.common.accountType)
    const tiles = w.findAll('label.tile')
    expect(tiles.map((x) => x.text())).toEqual([t.common.typeUser, t.common.typeProvider])
    expect((w.find('input[value="USER"]').element as HTMLInputElement).checked).toBe(true)
    await w.find('input[value="PROVIDER_MANAGER"]').setValue(true)
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['PROVIDER_MANAGER'])
  })
})
