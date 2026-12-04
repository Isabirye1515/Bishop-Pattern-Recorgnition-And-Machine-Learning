import katex from "katex";

interface EquationProps {
  latex: string;
  block?: boolean;
  label?: string;
}

export default function Equation({
  latex,
  block = false,
  label,
}: EquationProps) {
  const html = katex.renderToString(latex, {
    throwOnError: false,
    displayMode: block,
  });

  return (
    <div
      className={block ? "equation equation-block" : "equation"}
      aria-label={label ?? "Mathematical equation"}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
