// The only file to import from outside: "app-components/form". Files with _ are internal.

// Form builds the object from the inputs inside; required and validate stop it from being sent.
//
//   <Form onSubmit={(values: Person) => save(values)}>
//     <FormText required name="name" label={<Trans>Name</Trans>} maxLength={50} />
//     <FormText name="address.city" label={<Trans>City</Trans>} />     // { address: { city } }
//     <input name="note" />                                            // plain inputs work too
//     <Button type="submit"><Trans>Save</Trans></Button>
//   </Form>
//
// transform changes the whole object, validate returns errors by the names of the inputs:
//
//   <Form
//     transform={(raw: RawPassword) => ({ password: raw.password, isSame: raw.password === raw.repeat })}
//     validate={({ isSame }) => ({ repeat: isSame ? undefined : msg`Passwords differ` })}
//     onSubmit={({ password }) => save(password)}
//   >
export { Form } from "./form";
export type { FormErrors } from "./_form-context";

// Inputs. All of them have: name, label, help, required, error, value or defaultValue, onChange, transform, validate.
//
//   <FormText name="code" label="Code" transform={(text) => text.trim()} suggestions={["CEDAR", "BEECH"]} />
//   <FormText name="password" label="Password" type="password" />
//   <FormText compact name="search" label="Search" placeholder="Search" />   // small, the label is hidden; also in FormSelect
//   <FormNumber name="amount" label="Amount" min={0} validate={(amount) => amount > 100 ? msg`Too much` : undefined} />
//   <FormCheckbox name="active" label="Active" defaultValue />
//   <FormSelect
//     name="department_id"
//     label="Department"
//     placeholder="No department"                                      // null
//     options={[{ value: 1, label: "Carpentry" }]}
//     onChange={(id) => setDepartment(id)}                             // a number, like in the options
//   />
export { FormCheckbox } from "./form-checkbox";
export { FormNumber } from "./form-number";
export { FormSelect, type SelectOption } from "./form-select";
export { FormText } from "./form-text";

// A few inputs that give one value. The names inside are relative: "amount" is "price.amount" in the form.
//
//   <FormGroup
//     name="price"
//     label="Price"
//     transform={({ amount, currency }: RawMoney) => new Money(amount, currency)}
//     validate={(money) => ({ amount: money.amount > 0 ? undefined : msg`Must be positive` })}
//     onChange={(money) => setPrice(money)}                            // after any change inside
//   >
//     <FormNumber required name="amount" label="Amount" />
//     <FormSelect name="currency" label="Currency" options={CURRENCIES} />
//   </FormGroup>                                                       // { price: Money }
export { FormGroup } from "./form-group";

// For own inputs. A control that is not an input keeps its value in useCustomValue, and FieldAnchor represents it in the form.
//
//   const NONE: Date[] = []
//
//   function FormDays<V = Date[]>({ name, label, help, required, error, ...props }: InputFieldProps & ValueProps<Date[], V>) {
//     const days = useCustomValue({ name, required, error, initial: NONE, ...props })
//     return (
//       <FormField label={label} help={help} required={required} error={days.error}>
//         <Calendar value={days.value} onSelect={days.change} onBlur={days.touch} />
//         <FieldAnchor {...days.anchorProps} />
//       </FormField>
//     )
//   }
//
// FormField alone adds a label, help and error to anything: <FormField label="Department"><Text>CA</Text></FormField>
export { FieldAnchor } from "./field-anchor";
export { FormField, FormFieldError, type FormFieldProps, type InputFieldProps } from "./form-field";
export { useCustomValue, type CustomValueOptions } from "./use-custom-value";
export type { ValueProps } from "./_use-field-value";
