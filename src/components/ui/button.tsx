import * as React from 'react';
import {Slot} from '@radix-ui/react-slot';
import {cva,type VariantProps} from 'class-variance-authority';
import {clsx} from 'clsx';
const variants=cva('btn',{variants:{variant:{default:'primary',outline:'',ghost:'ghost'}},defaultVariants:{variant:'default'}});
export function Button({asChild=false,variant,className,...props}:React.ButtonHTMLAttributes<HTMLButtonElement>&VariantProps<typeof variants>&{asChild?:boolean}){
 const Component=asChild?Slot:'button';return <Component className={clsx(variants({variant}),className)} {...props}/>;
}
